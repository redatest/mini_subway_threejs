import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.redatest.minisubway",
  appName: "Mini Subway",
  webDir: "dist",
  android: { allowMixedContent: false },
};

export default config;
