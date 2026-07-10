import { NextResponse } from 'next/server';
import { query } from '@/lib/db.mjs';

// Always run fresh (no static caching) since data changes.
export const dynamic = 'force-dynamic';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    let from = searchParams.get('from');
    let to = searchParams.get('to');
    // Only accept well-formed YYYY-MM-DD; ignore anything else.
    if (!DATE_RE.test(from || '')) from = null;
    if (!DATE_RE.test(to || '')) to = null;

    const hasRange = Boolean(from && to);
    const params = hasRange ? [from, to] : [];

    // IST calendar day of each row, used for both grouping and filtering.
    const D = `(created_at AT TIME ZONE 'Asia/Kolkata')::date`;
    const wMain = hasRange ? `WHERE ${D} >= $1 AND ${D} <= $2` : '';
    const wAnd = hasRange ? `AND ${D} >= $1 AND ${D} <= $2` : '';

    const [
      totals,
      timing,
      perDay,
      decisions,
      sections,
      accuracy,
      recent,
      bounds,
    ] = await Promise.all([
      // Headline totals
      query(
        `
        SELECT
          COUNT(*)::int                                              AS total_runs,
          COUNT(DISTINCT job_id)::int                                AS unique_jobs,
          COUNT(*) FILTER (WHERE feedback IS NOT NULL)::int          AS reviewed_runs,
          COALESCE(SUM(total_input_tokens), 0)::bigint               AS total_input_tokens,
          COALESCE(SUM(total_output_tokens), 0)::bigint              AS total_output_tokens,
          MIN(created_at)                                            AS first_run,
          MAX(created_at)                                            AS last_run
        FROM survey_results
        ${wMain}
      `,
        params
      ),

      // Timing stats
      query(
        `
        SELECT
          ROUND(AVG(processing_time)::numeric, 1) AS avg_time,
          ROUND(MIN(processing_time)::numeric, 1) AS min_time,
          ROUND(MAX(processing_time)::numeric, 1) AS max_time,
          ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY processing_time))::numeric, 1) AS median_time
        FROM survey_results
        WHERE processing_time IS NOT NULL ${wAnd}
      `,
        params
      ),

      // Runs & avg time per day (IST calendar day)
      query(
        `
        SELECT
          TO_CHAR(${D}, 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS runs,
          ROUND(AVG(processing_time)::numeric, 1) AS avg_time,
          COALESCE(SUM(total_input_tokens), 0)::int  AS input_tokens,
          COALESCE(SUM(total_output_tokens), 0)::int AS output_tokens
        FROM survey_results
        ${wMain}
        GROUP BY 1
        ORDER BY 1
      `,
        params
      ),

      // Feedback decision breakdown
      query(
        `
        SELECT elem->>'decision' AS decision, COUNT(*)::int AS count
        FROM survey_results, jsonb_array_elements(feedback) elem
        WHERE jsonb_typeof(feedback) = 'array' ${wAnd}
        GROUP BY 1
        ORDER BY 2 DESC
      `,
        params
      ),

      // Feedback activity by section
      query(
        `
        SELECT elem->>'section' AS section, COUNT(*)::int AS count
        FROM survey_results, jsonb_array_elements(feedback) elem
        WHERE jsonb_typeof(feedback) = 'array' ${wAnd}
        GROUP BY 1
        ORDER BY 2 DESC
      `,
        params
      ),

      // Question-level accuracy
      query(
        `
        SELECT
          COUNT(*)::int AS total_questions,
          COUNT(*) FILTER (WHERE elem->>'decision' = 'matched')::int AS matched,
          COUNT(*) FILTER (WHERE elem->>'decision' = 'accept')::int  AS accepted,
          COUNT(*) FILTER (WHERE elem->>'decision' = 'reject')::int  AS rejected
        FROM survey_results, jsonb_array_elements(feedback) elem
        WHERE jsonb_typeof(feedback) = 'array' ${wAnd}
      `,
        params
      ),

      // Recent runs
      query(
        `
        SELECT
          result_id,
          job_id,
          TO_CHAR(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') AS created_at,
          ROUND(processing_time::numeric, 1) AS processing_time,
          total_input_tokens,
          total_output_tokens,
          (feedback IS NOT NULL) AS has_feedback,
          CASE WHEN jsonb_typeof(feedback) = 'array' THEN jsonb_array_length(feedback) ELSE 0 END AS feedback_items
        FROM survey_results
        ${wMain}
        ORDER BY created_at DESC
        LIMIT 100
      `,
        params
      ),

      // Full available date range (unfiltered) — for the custom picker bounds.
      query(`
        SELECT
          TO_CHAR(MIN(${D}), 'YYYY-MM-DD') AS min_day,
          TO_CHAR(MAX(${D}), 'YYYY-MM-DD') AS max_day
        FROM survey_results
      `),
    ]);

    const t = totals.rows[0];
    const acc = accuracy.rows[0];
    const totalQ = acc.total_questions || 0;
    const aiAccuracy = totalQ > 0 ? ((acc.matched + acc.accepted) / totalQ) * 100 : null;

    return NextResponse.json({
      range: { from, to },
      dateBounds: {
        min: bounds.rows[0].min_day,
        max: bounds.rows[0].max_day,
      },
      totals: {
        totalRuns: t.total_runs,
        uniqueJobs: t.unique_jobs,
        reviewedRuns: t.reviewed_runs,
        totalInputTokens: Number(t.total_input_tokens),
        totalOutputTokens: Number(t.total_output_tokens),
        firstRun: t.first_run,
        lastRun: t.last_run,
      },
      timing: {
        avg: Number(timing.rows[0].avg_time),
        min: Number(timing.rows[0].min_time),
        max: Number(timing.rows[0].max_time),
        median: Number(timing.rows[0].median_time),
      },
      accuracy: {
        totalQuestions: totalQ,
        matched: acc.matched,
        accepted: acc.accepted,
        rejected: acc.rejected,
        aiAccuracy,
      },
      perDay: perDay.rows,
      decisions: decisions.rows,
      sections: sections.rows,
      recent: recent.rows,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('metrics error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
