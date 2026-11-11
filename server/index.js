'use strict';

const thumbnailService = require('./services/thumbnail');
const videoController = require('./controllers/video');
const adminRoutes = require('./routes/admin');

module.exports = {
  register({ strapi }) {
    strapi.db.lifecycles.subscribe({
      models: ['plugin::upload.file'],
      async afterCreate({ result }) {
        if (!result?.mime?.startsWith('video/')) {
          return;
        }

        try {
          await strapi.plugin('video-thumbnail').service('thumbnail').generate(result.id);
        } catch (error) {
          strapi.log.error(`Could not generate a thumbnail for video ${result.id}: ${error.message}`);
        }
      },
    });
  },
  controllers: {
    video: videoController,
  },
  routes: {
    admin: {
      type: 'admin',
      routes: adminRoutes,
    },
  },
  services: {
    thumbnail: thumbnailService,
  },
};
