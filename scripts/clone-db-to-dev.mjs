/**
 * Copies every collection from khati-ghee-admin into khati-ghee-admin-dev.
 *
 *   bun --env-file=.env scripts/clone-db-to-dev.mjs
 */
import mongoose from "mongoose";

const uri = process.env.MONGODB_URL;
const sourceName = process.env.MONGODB_SOURCE_DB || "khati-ghee-admin";
const destName = process.env.MONGODB_DEST_DB || "khati-ghee-admin-dev";
const BATCH = 500;

if (!uri) {
  console.error("MONGODB_URL is missing");
  process.exit(1);
}

if (sourceName === destName) {
  console.error("Source and destination databases must be different");
  process.exit(1);
}

const source = await mongoose.createConnection(uri, { dbName: sourceName }).asPromise();
const dest = await mongoose.createConnection(uri, { dbName: destName }).asPromise();

const collections = await source.db.listCollections().toArray();
const names = collections
  .map((c) => c.name)
  .filter((name) => !name.startsWith("system."));

console.log(`Copying ${names.length} collections: ${sourceName} → ${destName}`);

for (const name of names) {
  const srcCol = source.db.collection(name);
  const destCol = dest.db.collection(name);
  const count = await srcCol.countDocuments();

  await destCol.deleteMany({});

  if (count > 0) {
    const cursor = srcCol.find({});
    let batch = [];
    let copied = 0;

    while (await cursor.hasNext()) {
      batch.push(await cursor.next());
      if (batch.length >= BATCH) {
        await destCol.insertMany(batch, { ordered: false });
        copied += batch.length;
        batch = [];
      }
    }

    if (batch.length) {
      await destCol.insertMany(batch, { ordered: false });
      copied += batch.length;
    }

    console.log(`  ${name}: ${copied}/${count}`);
  } else {
    console.log(`  ${name}: 0 (empty)`);
  }

  const indexes = await srcCol.indexes();
  for (const index of indexes) {
    if (index.name === "_id_") continue;
    const spec = { ...index.key };
    const options = { ...index };
    delete options.key;
    delete options.v;
    delete options.ns;
    try {
      await destCol.createIndex(spec, options);
    } catch (err) {
      console.warn(`  index skip ${name}.${index.name}: ${err.message}`);
    }
  }
}

await source.close();
await dest.close();
console.log("Done");
