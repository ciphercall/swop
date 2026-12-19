const MarketPlace = require("../../models/MarketPlace");
const Microsite = require("../../models/Microsite");
const {
    getDataFromRedis,
    setDataInRedis
  } = require('../../utils/redis');
  
  const createMarketPlaceEntry = async (marketType, micrositeId, marketPlaceObj) => {
    try {
      const Model = MarketPlace;
  
      // Step 1: Create marketplace entry in the database
      const [marketPlaceEntry, microsite] = await Promise.all([
        Model.create(marketPlaceObj),
        Microsite.findById(micrositeId),
      ]);
  
      if (!marketPlaceEntry || !microsite) {
        throw new Error("Marketplace creation failed.");
      }
  
      // Step 2: Update microsite info in the database
      if (!Array.isArray(microsite.info.marketPlace)) {
        microsite.info.marketPlace = [];
      }
      microsite.info.marketPlace.push(marketPlaceEntry._id);
      await microsite.save();
  
      // Step 3: Update Redis cache
      const userId = microsite.parentId?.toString();
      const cacheResults = await getDataFromRedis(userId);
  
      if (cacheResults) {
        const userCache = JSON.parse(cacheResults);
  
        // Ensure `microsites` is an array
        if (!Array.isArray(userCache.microsites)) {
          userCache.microsites = [];
        }
  
        // Find the microsite index in the cache
        const micrositeIndex = userCache.microsites.findIndex(
          (m) => m._id?.toString() === micrositeId.toString()
        );
  
        if (micrositeIndex === -1) {
          console.log("Microsite not found in cache. Adding it.");
          userCache.microsites.push(microsite);
        } else {
          // Ensure `marketPlace` array exists in the cache microsite info
          if (!Array.isArray(userCache.microsites[micrositeIndex].info.marketPlace)) {
            userCache.microsites[micrositeIndex].info.marketPlace = [];
          }
  
          // Push the new marketplace entry into the cache
          userCache.microsites[micrositeIndex].info.marketPlace.push(marketPlaceEntry);
  
          // Log the updated cache for debugging
          console.log(
            "Updated marketplace info in cache:",
            JSON.stringify(userCache.microsites[micrositeIndex].info.marketPlace, null, 2)
          );
        }
  
        // Save the updated user cache back to Redis
        await setDataInRedis(userId, userCache);
  
        return {
          redisCache: true,
          data: userCache,
        };
      }
  
      // If Redis cache is unavailable, return updated DB data
      return {
        redisCache: false,
        data: microsite,
      };
    } catch (error) {
      console.error("Error creating marketplace entry:", error);
      return false;
    }
  };
        
module.exports = { createMarketPlaceEntry };
