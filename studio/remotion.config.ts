import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
// Required for WebGL2 / Three.js / @remotion/three & lightLeak() rendering
Config.setChromiumOpenGlRenderer("angle");
