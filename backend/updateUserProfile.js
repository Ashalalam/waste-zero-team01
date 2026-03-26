const { MongoClient, ObjectId } = require("mongodb");

const uri =
  "mongodb://ashalalam2005_db_user:3lXl3N3sUrdGdOPO@ac-mibqvxf-shard-00-00.ckp1scw.mongodb.net:27017,ac-mibqvxf-shard-00-01.ckp1scw.mongodb.net:27017,ac-mibqvxf-shard-00-02.ckp1scw.mongodb.net:27017/?ssl=true&replicaSet=atlas-mibqvxf-shard-0&authSource=admin&retryWrites=true&w=majority";

async function updateUserProfile() {
  const client = new MongoClient(uri);

  try {
    console.log("Connecting to MongoDB...");
    await client.connect();
    const db = client.db("waste_zero");

    console.log("Finding open opportunities...");
    const opportunities = await db
      .collection("opportunities")
      .find({ status: "open" })
      .limit(1)
      .toArray();

    if (opportunities.length === 0) {
      console.log("No open opportunities found!");
      process.exit(1);
    }

    const opportunity = opportunities[0];
    console.log(`Found opportunity: "${opportunity.title}" in ${opportunity.location}`);
    console.log(`Required skills: ${opportunity.requiredSkills.join(", ")}`);

    // Update user profile with matching skills and location
    const userId = new ObjectId("69c381c53fc3120a9ec242f4");
    const updateResult = await db.collection("users").updateOne(
      { _id: userId },
      {
        $set: {
          skills: opportunity.requiredSkills,
          location: opportunity.location,
        },
      }
    );

    if (updateResult.modifiedCount > 0) {
      console.log(`SUCCESS: User profile updated!`);
      console.log(`Details:`);
      console.log(`   - Skills set to: ${opportunity.requiredSkills.join(", ")}`);
      console.log(`   - Location set to: ${opportunity.location}`);
    } else {
      console.log("User not found or no changes made");
    }
  } catch (error) {
    console.error("ERROR:", error.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

updateUserProfile().catch(console.error);
