import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StellarWalletsKit, Networks as KitNetworks, KitEventType } from "@creit.tech/stellar-wallets-kit";
import { FreighterModule } from "@creit.tech/stellar-wallets-kit/modules/freighter";
import { xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";
import { AlbedoModule } from "@creit.tech/stellar-wallets-kit/modules/albedo";
import { LobstrModule } from "@creit.tech/stellar-wallets-kit/modules/lobstr";
import { RabetModule } from "@creit.tech/stellar-wallets-kit/modules/rabet";
import { Asset, Operation, TransactionBuilder } from "minga";
import {
  FRIENDBOT_URL,
  NETWORK_PASSPHRASE,
  USDC_ASSET,
} from "../config";
import { existeCuenta, horizon, saldoMinga, saldoUsdc, type Firmante } from "./stellar";
import { traducirError } from "./errors";

StellarWalletsKit.init({
  modules: [new FreighterModule(), new xBullModule(), new AlbedoModule(), new LobstrModule(), new RabetModule()],
  network: KitNetworks.TESTNET,
});

export interface InfoCuenta {
  existe: boolean;
  xlm: string; // saldo nativo tal como lo reporta Horizon
  usdc: bigint;
  minga: bigint;
  tieneTrustline: boolean;
}

interface Wallet {
  address: string | null;
  conectando: boolean;
  info: InfoCuenta | null;
  cargandoInfo: boolean;
  errorConexion: string | null;
  firmante: Firmante | null;
  conectar: () => Promise<string | null>;
  desconectar: () => Promise<void>;
  refrescar: () => Promise<void>;
  fondear: () => Promise<void>;
  conseguirUsdc: (enFase: (fase: "firmando" | "enviando") => void) => Promise<string>;
}

const Ctx = createContext<Wallet | null>(null);

async function leerInfo(address: string): Promise<InfoCuenta> {
  let existe = false;
  let xlm = "0";
  let tieneTrustline = false;
  try {
    const cuenta = await horizon.loadAccount(address);
    existe = true;
    for (const saldo of cuenta.balances) {
      if (saldo.asset_type === "native") xlm = saldo.balance;
      if ("asset_code" in saldo && saldo.asset_code === "USDC" && saldo.asset_issuer === USDC_ASSET.getIssuer()) {
        tieneTrustline = true;
      }
    }
  } catch {
    existe = false;
  }
  const [usdc, minga] = existe ? await Promise.all([saldoUsdc(address), saldoMinga(address)]) : [0n, 0n];
  return { existe, xlm, usdc, minga, tieneTrustline };
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [errorConexion, setErrorConexion] = useState<string | null>(null);
  const [info, setInfo] = useState<InfoCuenta | null>(null);
  const [cargandoInfo, setCargandoInfo] = useState(false);
  const addressRef = useRef<string | null>(null);

  const refrescar = useCallback(async () => {
    const addr = addressRef.current;
    if (!addr) return;
    setCargandoInfo(true);
    try {
      setInfo(await leerInfo(addr));
    } finally {
      setCargandoInfo(false);
    }
  }, []);

  const conectar = useCallback(async () => {
    setErrorConexion(null);
    setConectando(true);
    try {
      const { address: addr } = await StellarWalletsKit.authModal();
      addressRef.current = addr;
      setAddress(addr);
      await refrescar();
      return addr;
    } catch (err) {
      setErrorConexion(traducirError(err));
      return null;
    } finally {
      setConectando(false);
    }
  }, [refrescar]);

  const desconectar = useCallback(async () => {
    try {
      await StellarWalletsKit.disconnect();
    } finally {
      addressRef.current = null;
      setAddress(null);
      setInfo(null);
    }
  }, []);

  const fondear = useCallback(async () => {
    const addr = addressRef.current;
    if (!addr) throw new Error("Primero conectá tu wallet.");
    const resp = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(addr)}`);
    if (!resp.ok) throw new Error("Friendbot no pudo fondear la cuenta. Probá de nuevo en unos segundos.");
    await refrescar();
  }, [refrescar]);

  /**
   * UNA transacción clásica: changeTrust de USDC (si falta) y pathPaymentStrictSend
   * de 100 XLM hacia USDC para la misma cuenta.
   */
  const conseguirUsdc = useCallback(
    async (enFase: (fase: "firmando" | "enviando") => void) => {
      const addr = addressRef.current;
      if (!addr) throw new Error("Primero conectá tu wallet.");
      if (!(await existeCuenta(addr))) throw new Error("La cuenta no existe todavía. Primero fondeala con Friendbot.");

      const cuenta = await horizon.loadAccount(addr);
      let tieneTrustline = false;
      for (const saldo of cuenta.balances) {
        if ("asset_code" in saldo && saldo.asset_code === "USDC" && saldo.asset_issuer === USDC_ASSET.getIssuer()) {
          tieneTrustline = true;
        }
      }

      const builder = new TransactionBuilder(cuenta, {
        fee: "100",
        networkPassphrase: NETWORK_PASSPHRASE,
      });
      if (!tieneTrustline) {
        builder.addOperation(Operation.changeTrust({ asset: USDC_ASSET }));
      }
      builder.addOperation(
        Operation.pathPaymentStrictSend({
          sendAsset: Asset.native(),
          sendAmount: "100",
          destination: addr,
          destAsset: USDC_ASSET,
          destMin: "1",
          path: [],
        })
      );
      builder.setTimeout(180);
      const tx = builder.build();

      enFase("firmando");
      const { signedTxXdr } = await StellarWalletsKit.signTransaction(tx.toXDR(), {
        networkPassphrase: NETWORK_PASSPHRASE,
        address: addr,
      });
      const firmada = TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE);

      enFase("enviando");
      const resp = await horizon.submitTransaction(firmada);
      await refrescar();
      return resp.hash;
    },
    [refrescar]
  );

  // Restaura la sesión guardada por el kit y escucha desconexiones externas.
  useEffect(() => {
    (async () => {
      try {
        const { address: addr } = await StellarWalletsKit.getAddress();
        if (addr) {
          addressRef.current = addr;
          setAddress(addr);
          await refrescar();
        }
      } catch {
        // no había sesión guardada
      }
    })();
    const off = StellarWalletsKit.on(KitEventType.DISCONNECT, () => {
      addressRef.current = null;
      setAddress(null);
      setInfo(null);
    });
    return off;
  }, [refrescar]);

  const firmante = useMemo<Firmante | null>(
    () =>
      address
        ? {
            address,
            signTransaction: (xdr, opts) =>
              StellarWalletsKit.signTransaction(xdr, {
                networkPassphrase: opts?.networkPassphrase ?? NETWORK_PASSPHRASE,
                address: opts?.address ?? address,
              }),
          }
        : null,
    [address]
  );

  const valor = useMemo<Wallet>(
    () => ({
      address,
      conectando,
      info,
      cargandoInfo,
      errorConexion,
      firmante,
      conectar,
      desconectar,
      refrescar,
      fondear,
      conseguirUsdc,
    }),
    [address, conectando, info, cargandoInfo, errorConexion, firmante, conectar, desconectar, refrescar, fondear, conseguirUsdc]
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWallet fuera de WalletProvider");
  return ctx;
}
