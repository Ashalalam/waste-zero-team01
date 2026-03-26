const { MongoClient, ObjectId } = require("mongodb");
const fs = require("fs");

const uri =
  "mongodb://ashalalam2005_db_user:3lXl3N3sUrdGdOPO@ac-mibqvxf-shard-00-00.ckp1scw.mongodb.net:27017,ac-mibqvxf-shard-00-01.ckp1scw.mongodb.net:27017,ac-mibqvxf-shard-00-02.ckp1scw.mongodb.net:27017/?ssl=true&replicaSet=atlas-mibqvxf-shard-0&authSource=admin&retryWrites=true&w=majority";

const log = (msg) => {
  console.log(msg);
  fs.appendFileSync("update_log.txt", msg + "\n");
};

async function updateUserProfile() {
  const client = new MongoClient(uri);

  try {
    log("Starting update...");
    await client.connect();
    log("Connected to MongoDB");
    const db = client.db("waste_zero");

    log("Fetching open opportunities...");
    const opportunities = await db
      .collection("opportunities")
      .find({ status: "open" })
      .limit(1)
      .toArray();

    log(`Found ${opportunities.length} opportunities`);
    
    if (opportunities.length === 0) {
      log("No open opportunities found");
      return;
    }

    const opp = opportunities[0];
    log(`Opportunity: ${opp.title}`);
    log(`Location: ${opp.location}`);
    log(`Skills: ${opp.requiredSkills.join(", ")}`);

    const userId = new ObjectId("69c381c53fc3120a9ec242f4");
    log(`Updating user: ${userId}`);

    const result = await db.collection("users").updateOne(
      { _id: userId },
      {
        $set: {
          skills: opp.requiredSkills,
          location: opp.location,
        },
      }
    );

    log(`Modified: ${result.modifiedCount}`);
    log("Update complete!");
  } catch (error) {
    log(`ERROR: ${error.message}`);
  } finally {
    await client.close();
  }
}

updateUserProfile();
