import './globals.css';

export const metadata = {
  title: 'IA Dashboard — Survey Results Analytics',
  description: 'Analytics for AI survey-processing results',
};

// Runs before paint to avoid a theme flash. Default is light; dark only if chosen.
const themeInit = `(function(){try{if(localStorage.getItem('theme')==='dark'){document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
