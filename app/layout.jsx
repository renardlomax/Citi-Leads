// app/layout.jsx
export const metadata = {
  title: "City Signal Leads",
  description: "Filterable Florida public-signal leads",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "ui-sans-serif, system-ui, Arial" }}>
        {children}
      </body>
    </html>
  );
}
