export const metadata = {
  title: 'CORE',
  description: '目標を積み上げるアプリ',
  manifest: '/manifest.json',
}

export const viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="CORE" />
      </head>
      <body style={{ margin: 0, padding: 0, background: '#f5f4f2' }}>
        {children}
      </body>
    </html>
  )
}
