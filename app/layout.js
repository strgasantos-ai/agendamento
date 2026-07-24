export const metadata = {
  title: "Cavi Optometria",
  description: "Cadastro clínico para optometria"
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
