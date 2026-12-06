import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CDWJQKIRVTMGSK7ITU5KJB63Q3VLLZFM6QMSR3K46ZY2U5NTHBIYUOI5",
  }
} as const

export const Errors = {
  1: {message:"InvalidAmount"},
  2: {message:"InvalidDeadline"},
  3: {message:"TextTooLong"},
  4: {message:"NotFound"},
  5: {message:"Closed"},
  6: {message:"GoalNotReached"},
  7: {message:"AlreadyClaimed"},
  8: {message:"StillOpen"},
  9: {message:"GoalReached"},
  10: {message:"NothingToRefund"}
}

export type Status = {tag: "Open", values: void} | {tag: "Claimed", values: void} | {tag: "Funded", values: void} | {tag: "Failed", values: void};





export interface Campaign {
  backers: u32;
  claimed: boolean;
  creator: string;
  /**
 * Unix timestamp (segundos).
 */
deadline: u64;
  description: string;
  /**
 * Meta en unidades del token (USDC tiene 7 decimales).
 */
goal: i128;
  /**
 * Lo que todavía está en custodia para esta minga.
 */
held: i128;
  id: u32;
  raised: i128;
  title: string;
}


export interface Client {
  /**
   * Construct and simulate a get transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get: ({id}: {id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Campaign>>

  /**
   * Construct and simulate a list transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Hasta `limit` mingas desde `start`.
   */
  list: ({start, limit}: {start: u32, limit: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Array<Campaign>>>

  /**
   * Construct and simulate a usdc transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  usdc: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a claim transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * El creador cobra lo recaudado cuando se alcanzó la meta. Puede cobrar
   * apenas se llega a la meta, sin esperar el plazo. Al cobrar se cierra.
   */
  claim: ({id}: {id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a count transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  count: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a create transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Crea una minga. Devuelve su id.
   */
  create: ({creator, title, description, goal, deadline}: {creator: string, title: string, description: string, goal: i128, deadline: u64}, options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a pledge transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Aporta `amount` a una minga. Antes, el aportante tiene que haber
   * aprobado al contrato en USDC (`approve`) por al menos ese monto.
   */
  pledge: ({backer, id, amount}: {backer: string, id: u32, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a refund transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Devuelve su aporte a un aportante si la minga venció sin llegar a la
   * meta. Le retira los MINGA recibidos (los que todavía tenga).
   */
  refund: ({backer, id}: {backer: string, id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a reward transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  reward: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a status transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  status: ({id}: {id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Status>>

  /**
   * Construct and simulate a balance transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * USDC en custodia en todo el contrato.
   */
  balance: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a pledge_of transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  pledge_of: ({id, backer}: {id: u32, backer: string}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {usdc, reward}: {usdc: string, reward: string},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({usdc, reward}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAACgAAAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAEAAAAAAAAAD0ludmFsaWREZWFkbGluZQAAAAACAAAAAAAAAAtUZXh0VG9vTG9uZwAAAAADAAAAAAAAAAhOb3RGb3VuZAAAAAQAAAAAAAAABkNsb3NlZAAAAAAABQAAAAAAAAAOR29hbE5vdFJlYWNoZWQAAAAAAAYAAAAAAAAADkFscmVhZHlDbGFpbWVkAAAAAAAHAAAAAAAAAAlTdGlsbE9wZW4AAAAAAAAIAAAAAAAAAAtHb2FsUmVhY2hlZAAAAAAJAAAAAAAAAA9Ob3RoaW5nVG9SZWZ1bmQAAAAACg==",
        "AAAAAgAAAAAAAAAAAAAABlN0YXR1cwAAAAAABAAAAAAAAAAPUmVjaWJlIGFwb3J0ZXMuAAAAAARPcGVuAAAAAAAAAChMbGVnw7MgYSBsYSBtZXRhIHkgZWwgY3JlYWRvciB5YSBjb2Jyw7MuAAAAB0NsYWltZWQAAAAAAAAAAEBMbGVnw7MgYSBsYSBtZXRhIHkgdmVuY2nDsyBlbCBwbGF6bzsgZmFsdGEgcXVlIGVsIGNyZWFkb3IgY29icmUuAAAABkZ1bmRlZAAAAAAAAAAAAEZWZW5jacOzIHNpbiBsbGVnYXIgYSBsYSBtZXRhOiBsb3MgYXBvcnRhbnRlcyBwdWVkZW4gcGVkaXIgZGV2b2x1Y2nDs24uAAAAAAAGRmFpbGVkAAA=",
        "AAAABQAAAAAAAAAAAAAAB0NsYWltZWQAAAAAAQAAAAdjbGFpbWVkAAAAAAMAAAAAAAAAAmlkAAAAAAAEAAAAAQAAAAAAAAAHY3JlYXRvcgAAAAATAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAA=",
        "AAAABQAAAAAAAAAAAAAAB0NyZWF0ZWQAAAAAAQAAAAdjcmVhdGVkAAAAAAMAAAAAAAAAAmlkAAAAAAAEAAAAAQAAAAAAAAAHY3JlYXRvcgAAAAATAAAAAQAAAAAAAAAEZ29hbAAAAAsAAAAAAAAAAA==",
        "AAAABQAAAAAAAAAAAAAAB1BsZWRnZWQAAAAAAQAAAAdwbGVkZ2VkAAAAAAMAAAAAAAAAAmlkAAAAAAAEAAAAAQAAAAAAAAAGYmFja2VyAAAAAAATAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAA=",
        "AAAAAQAAAAAAAAAAAAAACENhbXBhaWduAAAACgAAAAAAAAAHYmFja2VycwAAAAAEAAAAAAAAAAdjbGFpbWVkAAAAAAEAAAAAAAAAB2NyZWF0b3IAAAAAEwAAABpVbml4IHRpbWVzdGFtcCAoc2VndW5kb3MpLgAAAAAACGRlYWRsaW5lAAAABgAAAAAAAAALZGVzY3JpcHRpb24AAAAAEAAAADRNZXRhIGVuIHVuaWRhZGVzIGRlbCB0b2tlbiAoVVNEQyB0aWVuZSA3IGRlY2ltYWxlcykuAAAABGdvYWwAAAALAAAAMkxvIHF1ZSB0b2RhdsOtYSBlc3TDoSBlbiBjdXN0b2RpYSBwYXJhIGVzdGEgbWluZ2EuAAAAAAAEaGVsZAAAAAsAAAAAAAAAAmlkAAAAAAAEAAAAAAAAAAZyYWlzZWQAAAAAAAsAAAAAAAAABXRpdGxlAAAAAAAAEA==",
        "AAAABQAAAAAAAAAAAAAACFJlZnVuZGVkAAAAAQAAAAhyZWZ1bmRlZAAAAAMAAAAAAAAAAmlkAAAAAAAEAAAAAQAAAAAAAAAGYmFja2VyAAAAAAATAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAA=",
        "AAAAAAAAAAAAAAADZ2V0AAAAAAEAAAAAAAAAAmlkAAAAAAAEAAAAAQAAB9AAAAAIQ2FtcGFpZ24=",
        "AAAAAAAAACNIYXN0YSBgbGltaXRgIG1pbmdhcyBkZXNkZSBgc3RhcnRgLgAAAAAEbGlzdAAAAAIAAAAAAAAABXN0YXJ0AAAAAAAABAAAAAAAAAAFbGltaXQAAAAAAAAEAAAAAQAAA+oAAAfQAAAACENhbXBhaWdu",
        "AAAAAAAAAAAAAAAEdXNkYwAAAAAAAAABAAAAEw==",
        "AAAAAAAAAIxFbCBjcmVhZG9yIGNvYnJhIGxvIHJlY2F1ZGFkbyBjdWFuZG8gc2UgYWxjYW56w7MgbGEgbWV0YS4gUHVlZGUgY29icmFyCmFwZW5hcyBzZSBsbGVnYSBhIGxhIG1ldGEsIHNpbiBlc3BlcmFyIGVsIHBsYXpvLiBBbCBjb2JyYXIgc2UgY2llcnJhLgAAAAVjbGFpbQAAAAAAAAEAAAAAAAAAAmlkAAAAAAAEAAAAAQAAAAs=",
        "AAAAAAAAAAAAAAAFY291bnQAAAAAAAAAAAAAAQAAAAQ=",
        "AAAAAAAAAB9DcmVhIHVuYSBtaW5nYS4gRGV2dWVsdmUgc3UgaWQuAAAAAAZjcmVhdGUAAAAAAAUAAAAAAAAAB2NyZWF0b3IAAAAAEwAAAAAAAAAFdGl0bGUAAAAAAAAQAAAAAAAAAAtkZXNjcmlwdGlvbgAAAAAQAAAAAAAAAARnb2FsAAAACwAAAAAAAAAIZGVhZGxpbmUAAAAGAAAAAQAAAAQ=",
        "AAAAAAAAAIFBcG9ydGEgYGFtb3VudGAgYSB1bmEgbWluZ2EuIEFudGVzLCBlbCBhcG9ydGFudGUgdGllbmUgcXVlIGhhYmVyCmFwcm9iYWRvIGFsIGNvbnRyYXRvIGVuIFVTREMgKGBhcHByb3ZlYCkgcG9yIGFsIG1lbm9zIGVzZSBtb250by4AAAAAAAAGcGxlZGdlAAAAAAADAAAAAAAAAAZiYWNrZXIAAAAAABMAAAAAAAAAAmlkAAAAAAAEAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAA",
        "AAAAAAAAAINEZXZ1ZWx2ZSBzdSBhcG9ydGUgYSB1biBhcG9ydGFudGUgc2kgbGEgbWluZ2EgdmVuY2nDsyBzaW4gbGxlZ2FyIGEgbGEKbWV0YS4gTGUgcmV0aXJhIGxvcyBNSU5HQSByZWNpYmlkb3MgKGxvcyBxdWUgdG9kYXbDrWEgdGVuZ2EpLgAAAAAGcmVmdW5kAAAAAAACAAAAAAAAAAZiYWNrZXIAAAAAABMAAAAAAAAAAmlkAAAAAAAEAAAAAQAAAAs=",
        "AAAAAAAAAAAAAAAGcmV3YXJkAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAGc3RhdHVzAAAAAAABAAAAAAAAAAJpZAAAAAAABAAAAAEAAAfQAAAABlN0YXR1cwAA",
        "AAAAAAAAACVVU0RDIGVuIGN1c3RvZGlhIGVuIHRvZG8gZWwgY29udHJhdG8uAAAAAAAAB2JhbGFuY2UAAAAAAAAAAAEAAAAL",
        "AAAAAAAAAAAAAAAJcGxlZGdlX29mAAAAAAAAAgAAAAAAAAACaWQAAAAAAAQAAAAAAAAABmJhY2tlcgAAAAAAEwAAAAEAAAAL",
        "AAAAAAAAAJJgdXNkY2A6IGNvbnRyYXRvIGRlbCB0b2tlbiBlbiBxdWUgc2UgYXBvcnRhIChVU0RDIGRlIFRlc3RuZXQpLgpgcmV3YXJkYDogY29udHJhdG8gTUlOR0E7IGRlc3B1w6lzIGRlIGRlc3BsZWdhciwgc3UgYWRtaW4gcGFzYSBhIHNlcgplc3RlIGNvbnRyYXRvLgAAAAAADV9fY29uc3RydWN0b3IAAAAAAAACAAAAAAAAAAR1c2RjAAAAEwAAAAAAAAAGcmV3YXJkAAAAAAATAAAAAA==" ]),
      options
    )
  }
  public readonly fromJSON = {
    get: this.txFromJSON<Campaign>,
        list: this.txFromJSON<Array<Campaign>>,
        usdc: this.txFromJSON<string>,
        claim: this.txFromJSON<i128>,
        count: this.txFromJSON<u32>,
        create: this.txFromJSON<u32>,
        pledge: this.txFromJSON<null>,
        refund: this.txFromJSON<i128>,
        reward: this.txFromJSON<string>,
        status: this.txFromJSON<Status>,
        balance: this.txFromJSON<i128>,
        pledge_of: this.txFromJSON<i128>
  }
}