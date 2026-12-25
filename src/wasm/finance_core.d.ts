/* tslint:disable */
/* eslint-disable */

export function allocation_amount(allowance: number, ratio: number): number;

/**
 * Bridge WASM untuk calculate_sweep_core (menerima & mengembalikan JSON string).
 */
export function calculate_sweep_json(categories_json: string, expenses_json: string, allowance: number, from_iso: string, to_iso: string): string;

/**
 * Menghitung proyeksi tabungan dengan bunga majemuk bulanan (8%/tahun default di app).
 */
export function compound_savings_projection(principal: number, monthly_deposit: number, annual_rate: number, months: number): number;

export function per_day(yearly: number): number;

export function per_month(yearly: number): number;

export function per_week(yearly: number): number;

/**
 * Membulatkan angka positif ke kelipatan 500 terdekat (konsisten dengan src/lib/money.js).
 */
export function round_to_500(value: number): number;

export function to_yearly(amount: number, mode: string): number;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly allocation_amount: (a: number, b: number) => number;
    readonly calculate_sweep_json: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number, number, number];
    readonly compound_savings_projection: (a: number, b: number, c: number, d: number) => number;
    readonly per_day: (a: number) => number;
    readonly per_month: (a: number) => number;
    readonly per_week: (a: number) => number;
    readonly round_to_500: (a: number) => number;
    readonly to_yearly: (a: number, b: number, c: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
