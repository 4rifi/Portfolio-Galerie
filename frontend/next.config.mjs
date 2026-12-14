const demo = process.env.GALLERY_DEMO === "1";

export default demo ? {
  output: "export",
  basePath: process.env.DEMO_BASE_PATH || "",
  trailingSlash: true,
} : process.env.GALLERY_REVIEW === "1" ? { distDir: ".next-review" } : {};
