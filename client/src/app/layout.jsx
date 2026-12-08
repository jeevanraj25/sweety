import './globals.css';

export const metadata = {
  title: 'Sweety – Blood Glucose Tracker',
  description: 'Track daily blood glucose readings and view daily and monthly reports.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
