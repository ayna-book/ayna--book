
import {
  createAynaSatelliteEngine
} from "./ayna-satellite-telecommunication-engine.js";

const satellite =
  createAynaSatelliteEngine();

satellite.on("network:changed", status => {
  console.log("NETWORK:", status);
});

satellite.on("satellite:status", status => {
  console.log("SATELLITE:", status);
});

satellite.start();

console.log("ENGINE:", satellite.getStatus());

console.log(
  "SATELLITE CHECK:",
  await satellite.readSatelliteStatus()
);

console.log(
  "CONNECTION TEST:",
  await satellite.checkConnection()
);

// Local queue test
satellite.queueMessage(
  "AYNA BOOK emergency test message"
);

console.log(
  "MESSAGE QUEUE:",
  satellite.getQueuedMessages()
);
