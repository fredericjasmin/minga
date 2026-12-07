import { Navbar, Tabbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { useRuta } from "./lib/router";
import { WalletProvider } from "./lib/wallet";
import { HomePage } from "./pages/HomePage";
import { CreatePage } from "./pages/CreatePage";
import { MingaDetailPage } from "./pages/MingaDetailPage";
import { TransparencyPage } from "./pages/TransparencyPage";
import { AccountPage } from "./pages/AccountPage";

function Contenido() {
  const ruta = useRuta();
  switch (ruta.pagina) {
    case "crear":
      return <CreatePage />;
    case "minga":
      return <MingaDetailPage id={ruta.id} />;
    case "transparencia":
      return <TransparencyPage />;
    case "cuenta":
      return <AccountPage />;
    default:
      return <HomePage />;
  }
}

function Casco() {
  const ruta = useRuta();
  return (
    <>
      <Navbar ruta={ruta} />
      <main>
        <div className="contenedor">
          <Contenido />
        </div>
      </main>
      <Footer />
      <Tabbar ruta={ruta} />
    </>
  );
}

export default function App() {
  return (
    <WalletProvider>
      <Casco />
    </WalletProvider>
  );
}
