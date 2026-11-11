'use strict';

module.exports = [
  {
    method: 'GET',
    path: '/videos',
    handler: 'video.find',
    config: {
      policies: ['admin::isAuthenticatedAdmin'],
    },
  },
  {
    method: 'POST',
    path: '/videos/:id/thumbnail',
    handler: 'video.generate',
    config: {
      policies: ['admin::isAuthenticatedAdmin'],
    },
  },
];
