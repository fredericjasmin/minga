import { EXPLORER, MINGA_CONTRACT_ID, MINGA_TOKEN_ID, USDC_CONTRACT_ID } from "../config";
import { Logo } from "./icons";

export function Footer() {
  return (
    <footer className="footer">
      <div className="contenedor footer-inner">
        <p className="footer-marca">
          <Logo /> Minga, el dinero del barrio entre todos
        </p>
        <p>
          Minga es un prototipo de financiamiento colectivo en Stellar Testnet: los montos están en USDC de prueba,
          que no tiene valor real. Todo o nada: si una minga no llega a su meta, cada aportante recupera su dinero.
        </p>
        <div className="footer-links">
          <a href={EXPLORER.contract(MINGA_CONTRACT_ID)} target="_blank" rel="noreferrer">
            Contrato Minga
          </a>
          <a href={EXPLORER.contract(USDC_CONTRACT_ID)} target="_blank" rel="noreferrer">
            USDC de prueba
          </a>
          <a href={EXPLORER.contract(MINGA_TOKEN_ID)} target="_blank" rel="noreferrer">
            Token MINGA
          </a>
          <a href="https://stellar.org" target="_blank" rel="noreferrer">
            Stellar
          </a>
        </div>
      </div>
    </footer>
  );
}
