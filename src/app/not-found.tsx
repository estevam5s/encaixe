import Link from "next/link";
import { Header, Footer } from "@/components/loja/chrome";
export default function NotFound() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-[1160px] px-4 py-24 text-center">
        <h1 className="text-[40px] font-light">Página não encontrada</h1>
        <p className="mt-3 text-[#555]">O endereço pode ter mudado ou a extensão foi retirada da loja.</p>
        <Link href="/" className="mt-6 inline-flex h-10 items-center bg-[#FF5A36] px-6 font-semibold text-white">Voltar à loja</Link>
      </main>
      <Footer />
    </>
  );
}
