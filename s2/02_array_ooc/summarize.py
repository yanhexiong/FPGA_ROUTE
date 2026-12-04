import csv
import json
import re
import sys
from pathlib import Path


def parse_case(folder: Path) -> dict:
    n, period = map(float, folder.name[1:].split("_"))
    routed = (folder / "timing.kv").is_file()
    timing = {}
    if routed:
        timing = dict(
            line.split("=", 1)
            for line in (folder / "timing.kv").read_text().splitlines()
            if "=" in line
        )
        issues = next(
            line
            for line in (folder / "route_status.rpt").read_text().splitlines()
            if "nets with routing errors" in line
        )
        assert int(issues.split(":")[1]) == 0, f"Routing error in {folder}"

    report = folder / ("util.rpt" if routed else "synth_util.rpt")
    if not report.exists():
        raise SystemExit(f"Missing utilization report in {folder}")
    util = report.read_text()

    def count(*labels):
        for label in labels:
            match = re.search(
                r"^\s*\|\s*" + re.escape(label) + r"\s*\|\s*([\d.]+)\s*\|", util, re.M
            )
            if match:
                return float(match[1]) if "." in match[1] else int(match[1])
        raise ValueError(f"Missing {labels} in {report}")

    wns = float(timing["wns_ns"]) if routed else None
    whs = float(timing["whs_ns"]) if routed else None
    dsp = count("DSPs")
    exit_file = folder / "exit_code"
    exit_code = int(exit_file.read_text().strip()) if exit_file.is_file() else 0

    return dict(
        N=int(n),
        target_mhz=round(1000 / period, 3),
        LUT=count("CLB LUTs*", "CLB LUTs", "Slice LUTs*"),
        FF=count("CLB Registers", "Slice Registers"),
        DSP=dsp,
        BRAM36=count("Block RAM Tile"),
        URAM=count("URAM"),
        WNS_ns=wns,
        WHS_ns=whs,
        estimated_mhz=round(1000 / (period - wns), 3) if routed else None,
        confirmed_target_mhz=(
            round(1000 / period, 3) if routed and min(wns, whs) >= 0 else None
        ),
        nominal_PEs=int(n * n),
        mapped_outside_dsp=max(0, int(n * n) - dsp),
        bottleneck=(
            "synthesis only; DSP ceiling, fabric fallback"
            if not routed
            else "setup timing"
            if wns < 0
            else "hold timing"
            if whs < 0
            else f"routed; {dsp}/1248 DSP"
        ),
        setup_start=timing.get("setup_start"),
        setup_end=timing.get("setup_end"),
        vivado_exit_code=exit_code,
    )


def main() -> None:
    build = Path(sys.argv[1] if len(sys.argv) > 1 else "build")
    folders = sorted(
        (p for p in build.glob("n*") if p.is_dir()),
        key=lambda p: tuple(map(float, p.name[1:].split("_"))),
    )
    if not folders:
        raise SystemExit(f"No n*_* case directories found under {build}")

    rows = [parse_case(folder) for folder in folders]
    with (build / "results.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
    (build / "results.json").write_text(json.dumps(rows, indent=2) + "\n")

    print(
        f"{'N':>4} {'Target':>8} {'LUT':>7} {'FF':>7} {'DSP':>6} "
        f"{'WNS(ns)':>9} {'WHS(ns)':>9} {'Est(MHz)':>10} {'Status'}"
    )
    for r in rows:
        wns = f"{r['WNS_ns']:+.3f}" if r["WNS_ns"] is not None else "-"
        whs = f"{r['WHS_ns']:+.3f}" if r["WHS_ns"] is not None else "-"
        est = f"{r['estimated_mhz']:.1f}" if r["estimated_mhz"] is not None else "-"
        print(
            f"{r['N']:>4} {r['target_mhz']:>8.1f} {r['LUT']:>7} {r['FF']:>7} "
            f"{r['DSP']:>6} {wns:>9} {whs:>9} {est:>10} {r['bottleneck']}"
        )


if __name__ == "__main__":
    main()
