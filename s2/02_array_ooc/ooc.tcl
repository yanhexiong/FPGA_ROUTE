# Vivado 2023.1 非工程 OOC 综合与实现脚本（目标器件：EdgeBoard FZ5D xczu5ev-sfvc784-1-i）
# 用法：vivado -mode batch -source ooc.tcl -tclargs <N> <period_ns> [out_dir]
if {[llength $argv] < 2} {
    error "Usage: ooc.tcl <N> <period_ns> [out_dir]"
}
lassign $argv n period out
if {$out eq ""} {
    set out [pwd]
}
file mkdir $out

set part xczu5ev-sfvc784-1-i
set here [file dirname [file normalize [info script]]]
set_param general.maxThreads 4

read_verilog $here/systolic_array.v

set fp [open $out/clock.xdc w]
puts $fp "create_clock -name core -period $period \[get_ports clk\]"
close $fp
read_xdc $out/clock.xdc

synth_design -top systolic_array -part $part -mode out_of_context -generic N=$n

# FZ5D 共 1,248 个 DSP48E2；N*N 超限时保留综合阶段溢出结果，跳过布线
if {$n * $n > 1248} {
    report_utilization -file $out/synth_util.rpt
    puts "FZ5D_DSP_CAPACITY_POINT_SYNTH_ONLY"
} else {
    write_checkpoint -force $out/synth.dcp
    report_utilization -file $out/synth_util.rpt
    report_timing_summary -delay_type min_max -file $out/synth_timing.rpt

    opt_design
    place_design -no_bufg_opt
    phys_opt_design
    route_design

    write_checkpoint -force $out/routed.dcp
    report_route_status -file $out/route_status.rpt
    report_utilization -file $out/util.rpt
    report_timing_summary -delay_type min_max -file $out/timing.rpt
    report_drc -file $out/drc.rpt

    set setup [get_timing_paths -quiet -max_paths 1 -delay_type max]
    set hold [get_timing_paths -quiet -max_paths 1 -delay_type min]
    if {![llength $setup] || ![llength $hold]} {
        error "No timed setup or hold paths"
    }

    set fp [open $out/timing.kv w]
    puts $fp "wns_ns=[get_property SLACK $setup]"
    puts $fp "whs_ns=[get_property SLACK $hold]"
    puts $fp "clocks=[get_clocks]"
    puts $fp "setup_start=[get_property STARTPOINT_PIN $setup]"
    puts $fp "setup_end=[get_property ENDPOINT_PIN $setup]"
    close $fp
    puts "FZ5D_ROUTE_COMPLETE"
}

set fp [open $out/exit_code w]
puts $fp 0
close $fp
