import mongoose from "mongoose";

let isConnected: boolean = false;

let MONGODB_DB_NAME = "khati-ghee-admin";
if (process.env.ENV === "development") {
  MONGODB_DB_NAME = "khati-ghee-admin-dev";
}

export const connectToDB = async (): Promise<void> => {
  mongoose.set("strictQuery", true)

  if (isConnected) {
    console.log("MongoDB is already connected");
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URL || "", {
      dbName: MONGODB_DB_NAME 
    })

    isConnected = true;
    console.log("MongoDB is connected");
  } catch (err) {
    console.log(err)
  }
}