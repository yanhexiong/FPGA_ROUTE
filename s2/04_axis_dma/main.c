/*
 * S2-04 FZ5D 4 KiB Simple AXI DMA 回环测试程序（Vitis standalone）。
 * 规格见同目录 README.md「第三步」。TODO 处由实验者完成。
 *
 * 在 Vitis 中的用法：导入 S2-04 导出的 XSA 创建 Platform 与应用工程，
 * 将主源文件替换为本文件。参考驱动示例：BSP 中 axidma 的 xaxidma_example_simple_poll.c。
 */
#include "xaxidma.h"
#include "xil_cache.h"
#include "xil_printf.h"
#include "xparameters.h"
#include "xtime_l.h"

enum { BYTES = 4096, WORDS = BYTES / sizeof(u32) };

/* 4 KiB 对齐，确保单次 Simple DMA 传输不跨越 4 KiB 突发边界 */
static u32 tx[WORDS] __attribute__((aligned(BYTES)));
static u32 rx[WORDS] __attribute__((aligned(BYTES)));
static XAxiDma dma;

static int wait_done(void)
{
    XTime begin, now;
    XTime_GetTime(&begin);
    for (;;) {
        u32 tx_sr = XAxiDma_ReadReg(dma.RegBase + XAXIDMA_TX_OFFSET, XAXIDMA_SR_OFFSET);
        u32 rx_sr = XAxiDma_ReadReg(dma.RegBase + XAXIDMA_RX_OFFSET, XAXIDMA_SR_OFFSET);
        if ((tx_sr | rx_sr) & XAXIDMA_ERR_ALL_MASK) {
            xil_printf("FAIL DMA error tx_sr=%08x rx_sr=%08x\r\n", tx_sr, rx_sr);
            return 1;
        }
        if ((tx_sr & XAXIDMA_IDLE_MASK) && (rx_sr & XAXIDMA_IDLE_MASK)) {
            return 0;
        }
        XTime_GetTime(&now);
        if (now - begin > COUNTS_PER_SECOND) {
            xil_printf("FAIL DMA timeout tx_sr=%08x rx_sr=%08x\r\n", tx_sr, rx_sr);
            return 1;
        }
    }
}

int main(void)
{
    /* TODO 1：初始化 AXI DMA 驱动并确认未开启 Scatter-Gather：
     *         XAxiDma_LookupConfig(XPAR_AXIDMA_0_DEVICE_ID)、XAxiDma_CfgInitialize(&dma, cfg)、
     *         检查 !XAxiDma_HasSg(&dma)，并禁用 MM2S 与 S2MM 中断。
     */

    /* TODO 2：检查 tx、rx 地址是否按 BYTES（4096）对齐，且整体落在低 2 GiB（< 0x80000000）内。
     *         （32 位 DMA 默认经 HP0 访问 HP0_DDR_LOW；链接脚本若将数组放进高 6 GiB 会访存失败。）
     */

    for (unsigned test = 0; test < 3; ++test) {
        for (unsigned i = 0; i < WORDS; ++i) {
            tx[i] = (0x9e3779b9U * i) ^ (0x12345678U + test);
            rx[i] = ~tx[i];
        }

        /* TODO 3：刷新 Cache（Xil_DCacheFlushRange((UINTPTR)tx, BYTES) 与 rx），
         *         使 CPU 写入的数据落到 DDR 内存。
         */

        /* TODO 4：按“先配 S2MM 接收、后配 MM2S 发送”的顺序调用 XAxiDma_SimpleTransfer，
         *         调用 wait_done() 等待完成，并读取 XAXIDMA_RX_OFFSET + XAXIDMA_BUFFLEN_OFFSET
         *         校验实际接收字节数是否等于 BYTES。
         */

        /* TODO 5：失效接收缓冲区 Cache（Xil_DCacheInvalidateRange((UINTPTR)rx, BYTES)），
         *         然后逐字比对 rx[i] 与 tx[i]。
         */
    }

    xil_printf("PASS FZ5D AXI DMA 3 x 4096 bytes\r\n");
    return 0;
}
