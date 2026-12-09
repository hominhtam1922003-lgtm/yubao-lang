import { defineConfig } from 'vitest/config';

/**
 * Cấu hình Vitest ổn định cho bộ 100+ file kiểm thử (gồm các cổng đọc kho 17.837 MP3, 1.590 nét chữ và mô phỏng 4 chặng):
 * - Giới hạn tối đa 4 worker fork song song để tránh nghẽn I/O đĩa & đói kênh IPC (`Timeout calling "onTaskUpdate"`).
 * - Nâng `testTimeout` lên 30s và `hookTimeout` lên 20s để các ca kiểm toán toàn kho không bị gãy chập chờn khi chạy đồng thời.
 */
export default defineConfig({
  test: {
    testTimeout: 60_000,
    hookTimeout: 30_000,
    pool: 'forks',
    poolOptions: {
      forks: {
        maxForks: 2,
      },
    },
  },
});
