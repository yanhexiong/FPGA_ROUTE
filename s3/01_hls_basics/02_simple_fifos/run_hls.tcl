#
# Copyright 1986-2022 Xilinx, Inc. All Rights Reserved.
# Copyright 2022-2023 Advanced Micro Devices, Inc. All Rights Reserved.
# Adapted for FZ5D (xczu5ev-sfvc784-1-i, 4 ns / 250 MHz) baseline vs DATAFLOW comparison.
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#   http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# 用法（在当前目录执行）：
#   ../../../setup/vivado-env.sh vitis_hls -f run_hls.tcl
#

open_project -reset proj_simple_fifos

add_files diamond.cpp
add_files -tb diamond_test.cpp
add_files -tb result.golden.dat

set_top diamond

# ==============================================================================
# Solution 1：串行基线（无 DATAFLOW，funcA -> funcB -> funcC -> funcD 依次执行）
# ==============================================================================
open_solution -reset sol_base
set_part {xczu5ev-sfvc784-1-i}
create_clock -period 4 -name default

csim_design
csynth_design
cosim_design

# ==============================================================================
# Solution 2：DATAFLOW 任务级流水优化版（由实验者补全 TODO 指令并对比）
# ==============================================================================
open_solution -reset sol_opt
set_part {xczu5ev-sfvc784-1-i}
create_clock -period 4 -name default

# TODO：在此开启 DATAFLOW 并指定通道类型为浅 FIFO（例如深度 2）：
#   set_directive_dataflow diamond
#   config_dataflow -default_channel fifo -fifo_depth 2

csynth_design
cosim_design

exit
