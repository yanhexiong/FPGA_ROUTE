#
# Copyright 1986-2022 Xilinx, Inc. All Rights Reserved.
# Copyright 2022-2023 Advanced Micro Devices, Inc. All Rights Reserved.
# Adapted for FZ5D (xczu5ev-sfvc784-1-i, 4 ns / 250 MHz) baseline vs optimized comparison.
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

open_project -reset proj_loop_pipeline

add_files loop_pipeline.cpp
add_files -tb loop_pipeline_test.cpp
add_files -tb result.golden.dat

set_top loop_pipeline

# ==============================================================================
# Solution 1：无流水基线（关闭 2023.1 自动循环流水，观察串行执行延迟）
# ==============================================================================
open_solution -reset sol_base
set_part {xczu5ev-sfvc784-1-i}
create_clock -period 4 -name default

config_compile -pipeline_loops 0
set_directive_pipeline -off loop_pipeline/LOOP_J
set_directive_pipeline -off loop_pipeline/LOOP_I

csim_design
csynth_design
cosim_design

# ==============================================================================
# Solution 2：循环流水优化版（由实验者补全 TODO 指令并对比延迟、II 与资源）
# ==============================================================================
open_solution -reset sol_opt
set_part {xczu5ev-sfvc784-1-i}
create_clock -period 4 -name default

config_compile -pipeline_loops 0

# TODO：在此添加流水线指令，依次对比不同层级的优化效果：
#   进阶 1（内环流水）：set_directive_pipeline -II 1 loop_pipeline/LOOP_J
#   进阶 2（外环流水，自动展开内环）：set_directive_pipeline -II 1 loop_pipeline/LOOP_I
#   进阶 3（顶层流水 + 展开数组）：
#     set_directive_pipeline -II 1 loop_pipeline
#     set_directive_array_partition -type complete -dim 0 loop_pipeline A

csynth_design
cosim_design

exit
