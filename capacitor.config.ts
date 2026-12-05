import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.iaforeveryone.keybox",
  appName: "KeyBox",
  webDir: "dist",
  android: {
    allowMixedContent: false,
  },
};

export default config;
