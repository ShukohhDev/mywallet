use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use wasm_bindgen::prelude::*;

pub const DAYS_PER_YEAR: f64 = 365.0;
pub const MONTHS_PER_YEAR: f64 = 12.0;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CategoryInput {
    pub id: String,
    pub name: String,
    pub ratio: f64,
    #[serde(default)]
    pub off: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExpenseInput {
    #[serde(rename = "categoryId")]
    pub category_id: String,
    pub amount: f64,
    pub date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SweepCategoryBreakdown {
    #[serde(rename = "categoryId")]
    pub category_id: String,
    #[serde(rename = "categoryName")]
    pub category_name: String,
    pub allocated: f64,
    pub spent: f64,
    pub diff: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SweepSummary {
    #[serde(rename = "totalSurplus")]
    pub total_surplus: f64,
    #[serde(rename = "totalOverspent")]
    pub total_overspent: f64,
    #[serde(rename = "netSwept")]
    pub net_swept: f64,
    pub breakdown: Vec<SweepCategoryBreakdown>,
}

/// Membulatkan angka positif ke kelipatan 500 terdekat (konsisten dengan src/lib/money.js).
#[wasm_bindgen]
pub fn round_to_500(value: f64) -> f64 {
    if !value.is_finite() || value <= 0.0 {
        return 0.0;
    }
    (value / 500.0).round() * 500.0
}

#[wasm_bindgen]
pub fn to_yearly(amount: f64, mode: &str) -> f64 {
    if !amount.is_finite() || amount <= 0.0 {
        return 0.0;
    }
    if mode == "week" {
        (amount * DAYS_PER_YEAR) / 7.0
    } else {
        amount * MONTHS_PER_YEAR
    }
}

#[wasm_bindgen]
pub fn per_day(yearly: f64) -> f64 {
    yearly / DAYS_PER_YEAR
}

#[wasm_bindgen]
pub fn per_week(yearly: f64) -> f64 {
    (yearly * 7.0) / DAYS_PER_YEAR
}

#[wasm_bindgen]
pub fn per_month(yearly: f64) -> f64 {
    yearly / MONTHS_PER_YEAR
}

#[wasm_bindgen]
pub fn allocation_amount(allowance: f64, ratio: f64) -> f64 {
    if allowance <= 0.0 || ratio <= 0.0 || !allowance.is_finite() || !ratio.is_finite() {
        return 0.0;
    }
    round_to_500(allowance * ratio)
}

/// Menghitung proyeksi tabungan dengan bunga majemuk bulanan (8%/tahun default di app).
#[wasm_bindgen]
pub fn compound_savings_projection(
    principal: f64,
    monthly_deposit: f64,
    annual_rate: f64,
    months: u32,
) -> f64 {
    let monthly_rate = (1.0 + annual_rate).powf(1.0 / 12.0) - 1.0;
    let mut balance = principal.max(0.0);
    let deposit = monthly_deposit.max(0.0);
    for _ in 0..months {
        balance = balance * (1.0 + monthly_rate) + deposit;
    }
    balance.round()
}

/// Versi Rust murni untuk menghitung sisa bersih periode (sweep).
pub fn calculate_sweep_core(
    categories: &[CategoryInput],
    expenses: &[ExpenseInput],
    allowance: f64,
    from_iso: &str,
    to_iso: &str,
) -> SweepSummary {
    let mut spent: HashMap<&str, f64> = HashMap::new();
    for exp in expenses {
        if exp.date.as_str() < from_iso || exp.date.as_str() > to_iso {
            continue;
        }
        *spent.entry(exp.category_id.as_str()).or_insert(0.0) += exp.amount.max(0.0);
    }

    let mut total_surplus = 0.0;
    let mut total_overspent = 0.0;
    let mut breakdown = Vec::with_capacity(categories.len());
    let mut known_ids: HashSet<&str> = HashSet::with_capacity(categories.len());

    for cat in categories {
        known_ids.insert(cat.id.as_str());
        let allocated = allocation_amount(allowance, cat.ratio);
        let actual = spent.get(cat.id.as_str()).copied().unwrap_or(0.0);
        let diff = allocated - actual;
        if diff > 0.0 {
            total_surplus += diff;
        } else if diff < 0.0 {
            total_overspent += diff.abs();
        }
        breakdown.push(SweepCategoryBreakdown {
            category_id: cat.id.clone(),
            category_name: cat.name.clone(),
            allocated,
            spent: actual,
            diff,
        });
    }

    for (cat_id, amount) in spent {
        if !known_ids.contains(cat_id) {
            total_overspent += amount;
            breakdown.push(SweepCategoryBreakdown {
                category_id: cat_id.to_string(),
                category_name: "Lainnya".to_string(),
                allocated: 0.0,
                spent: amount,
                diff: -amount,
            });
        }
    }

    let net_swept = (total_surplus - total_overspent).max(0.0);
    SweepSummary {
        total_surplus,
        total_overspent,
        net_swept,
        breakdown,
    }
}

/// Bridge WASM untuk calculate_sweep_core (menerima & mengembalikan JSON string).
#[wasm_bindgen]
pub fn calculate_sweep_json(
    categories_json: &str,
    expenses_json: &str,
    allowance: f64,
    from_iso: &str,
    to_iso: &str,
) -> Result<String, JsValue> {
    let categories: Vec<CategoryInput> = serde_json::from_str(categories_json)
        .map_err(|err| JsValue::from_str(&format!("Invalid categories JSON: {err}")))?;
    let expenses: Vec<ExpenseInput> = serde_json::from_str(expenses_json)
        .map_err(|err| JsValue::from_str(&format!("Invalid expenses JSON: {err}")))?;
    let summary = calculate_sweep_core(&categories, &expenses, allowance, from_iso, to_iso);
    serde_json::to_string(&summary)
        .map_err(|err| JsValue::from_str(&format!("Serialization error: {err}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_to_500_handles_edges() {
        assert_eq!(round_to_500(0.0), 0.0);
        assert_eq!(round_to_500(-1000.0), 0.0);
        assert_eq!(round_to_500(f64::NAN), 0.0);
        assert_eq!(round_to_500(1240.0), 1000.0);
        assert_eq!(round_to_500(1250.0), 1500.0);
        assert_eq!(round_to_500(28500.0), 28500.0);
    }

    #[test]
    fn yearly_conversions_match_js_logic() {
        let yearly_month = to_yearly(1_000_000.0, "month");
        assert_eq!(yearly_month, 12_000_000.0);
        assert!((per_month(yearly_month) - 1_000_000.0).abs() < 1e-6);

        let yearly_week = to_yearly(200_000.0, "week");
        assert!((per_week(yearly_week) - 200_000.0).abs() < 1e-6);
    }

    #[test]
    fn sweep_offsets_overspent_and_tracks_unknown_categories() {
        let cats = vec![
            CategoryInput { id: "makan".into(), name: "Makan".into(), ratio: 0.5, off: false },
            CategoryInput { id: "transport".into(), name: "Transport".into(), ratio: 0.5, off: false },
        ];
        let exps = vec![
            ExpenseInput { category_id: "makan".into(), amount: 60_000.0, date: "2026-12-02".into() },
            ExpenseInput { category_id: "transport".into(), amount: 10_000.0, date: "2026-12-03".into() },
            ExpenseInput { category_id: "unknown".into(), amount: 5_000.0, date: "2026-12-04".into() },
            ExpenseInput { category_id: "makan".into(), amount: 99_000.0, date: "2026-11-01".into() },
        ];
        let summary = calculate_sweep_core(&cats, &exps, 100_000.0, "2026-12-01", "2026-12-07");
        assert_eq!(summary.total_surplus, 40_000.0);
        assert_eq!(summary.total_overspent, 15_000.0);
        assert_eq!(summary.net_swept, 25_000.0);
    }

    #[test]
    fn compound_savings_grows_over_time() {
        let projected = compound_savings_projection(1_000_000.0, 200_000.0, 0.08, 12);
        assert!(projected > 3_400_000.0);
    }
}
