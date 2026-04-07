const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'assignment5';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

function getScreenName(tweet) {
  return tweet.user?.screen_name ?? tweet.screen_name ?? null;
}

async function main() {
  const mongo = new MongoClient(MONGO_URI);
  const redis = createClient({ url: REDIS_URL });

  redis.on('error', (err) => console.error('Redis Client Error:', err));

  try {
    await mongo.connect();
    await redis.connect();

    const db = mongo.db(DB_NAME);
    const tweets = db.collection('tweets');

    await redis.del('screen_names');

    const cursor = tweets.find({}, { projection: { screen_name: 1, 'user.screen_name': 1 } });

    for await (const tweet of cursor) {
      const screenName = getScreenName(tweet);
      if (screenName) {
        await redis.sAdd('screen_names', screenName);
      }
    }

    const distinctUsers = await redis.sCard('screen_names');
    console.log(`There are ${distinctUsers} distinct users in the dataset`);
  } catch (error) {
    console.error('Query 3 failed:', error);
  } finally {
    await mongo.close();
    await redis.quit();
  }
}

main();