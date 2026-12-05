import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setConcurrency(Number(process.env.FILM_CONCURRENCY || 2));
Config.setChromiumOpenGlRenderer("angle");
// A Chromium that is already on the machine (CI, a cloud box): FILM_CHROME=/path/to/chrome
if (process.env.FILM_CHROME) Config.setBrowserExecutable(process.env.FILM_CHROME);
