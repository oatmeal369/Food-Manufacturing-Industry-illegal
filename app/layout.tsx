import "../styles.css";

export const metadata = {
  title: "SafeNutri | 식품 행정처분 사례",
  description: "식품안전나라 I0480 행정처분 사례를 식품유형과 처분종류별로 탐색합니다."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
