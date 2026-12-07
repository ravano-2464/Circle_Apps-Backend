import buffer from "buffer";

// Node.js 25+ removed buffer.SlowBuffer, which older jsonwebtoken/jwa deps still read
const bufferModule = buffer as unknown as {
  SlowBuffer?: typeof Buffer;
};

if (typeof bufferModule.SlowBuffer === "undefined") {
  bufferModule.SlowBuffer = Buffer;
}
