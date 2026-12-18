import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import AccountClientShell from "./AccountClientShell";

export const dynamic = "force-static";
export const metadata = {
  title: "我的账户 | 灵犀场 LINGXIFIELD",
  robots: { index: false, follow: false }
};

export default function AccountPage() {
  return (
    <>
      <Nav />
      <main className="lx11-page" style={{background:"var(--lx-bg)"}}>
        <section className="mx-auto w-full max-w-[1720px] px-3 py-5 sm:px-6 md:py-8">
          <AccountClientShell />
        </section>
      </main>
      <Footer />
    </>
  );
}
