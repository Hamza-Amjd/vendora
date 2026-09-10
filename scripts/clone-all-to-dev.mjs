/**
 * Clones every registered store's production database into its dev database.
 *
 *   bun --env-file=.env scripts/clone-all-to-dev.mjs            # all tenants
 *   bun --env-file=.env scripts/clone-all-to-dev.mjs --slug trulydidas
 *   bun --env-file=.env scripts/clone-all-to-dev.mjs --dry-run
 *
 * Destination names come from the tenant's dev profile, falling back to
 * "<dbName>-dev". Destination collections are emptied before copying, so this
 * is destructive to the DEV database only - it refuses to run if a source and
 * destination resolve to the same name.
 */
import mongoose from "mongoose";

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith("--")) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (!next || next.startsWith("--")) args[key] = true;
  else { args[key] = next; i++; }
}

const uri = process.env.MONGODB_URL;
const platformDb = process.env.PLATFORM_DB_NAME || "platform";
const BATCH = 500;
const dryRun = Boolean(args["dry-run"]);

if (!uri) { console.error("MONGODB_URL is missing"); process.exit(1); }

const platform = await mongoose.createConnection(uri, { dbName: platformDb }).asPromise();

const query = args.slug ? { slug: String(args.slug).toLowerCase() } : {};
const tenants = await platform.db.collection("tenants").find(query).toArray();

if (!tenants.length) {
  console.error(args.slug ? `No tenant with slug "${args.slug}"` : "No tenants registered yet");
  await platform.close();
  process.exit(1);
}

const plan = tenants.map((t) => ({
  slug: t.slug,
  source: t.dbName,
  dest: t.dev?.dbName || t.dbNameDev || `${t.dbName}-dev`,
}));

console.log(`\n${dryRun ? "Would clone" : "Cloning"} ${plan.length} store(s):`);
for (const p of plan) console.log(`  ${p.slug.padEnd(16)} ${p.source} -> ${p.dest}`);
console.log("");

const conflict = plan.find((p) => p.source === p.dest);
if (conflict) {
  console.error(`Refusing to run: "${conflict.slug}" has the same source and destination ("${conflict.source}")`);
  await platform.close();
  process.exit(1);
}

if (dryRun) { await platform.close(); process.exit(0); }

for (const { slug, source: sourceName, dest: destName } of plan) {
  console.log(`[${slug}] ${sourceName} -> ${destName}`);

  const source = await mongoose.createConnection(uri, { dbName: sourceName }).asPromise();
  const dest = await mongoose.createConnection(uri, { dbName: destName }).asPromise();

  if (destName === sourceName) {
    throw new Error(`Safety check failed: destName (${destName}) matches sourceName (${sourceName})`);
  }

  console.log(`   Cleaning all existing collections in ${destName}...`);
  const destCollections = (await dest.db.listCollections().toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith("system."));

  for (const colName of destCollections) {
    const col = dest.db.collection(colName);
    try {
      await col.drop();
      console.log(`   dropped collection: ${colName}`);
    } catch {
      await col.deleteMany({});
      console.log(`   emptied collection: ${colName}`);
    }
  }

  const names = (await source.db.listCollections().toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith("system."));

  for (const name of names) {
    const srcCol = source.db.collection(name);
    const destCol = dest.db.collection(name);
    const count = await srcCol.countDocuments();

    await destCol.deleteMany({});

    let copied = 0;
    if (count > 0) {
      const cursor = srcCol.find({});
      let batch = [];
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
    }
    console.log(`   ${name}: ${copied}/${count}`);

    for (const index of await srcCol.indexes()) {
      if (index.name === "_id_") continue;
      const spec = { ...index.key };
      const options = { ...index };
      delete options.key; delete options.v; delete options.ns;
      try { await destCol.createIndex(spec, options); }
      catch (err) { console.warn(`   index skip ${name}.${index.name}: ${err.message}`); }
    }
  }

  await source.close();
  await dest.close();
}

await platform.close();
console.log("\nDone.");
