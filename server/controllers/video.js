'use strict';

const PAGE_SIZE = 25;

module.exports = ({ strapi }) => ({
  async find(ctx) {
    const requestedPage = Number.parseInt(ctx.query.page, 10);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const where = {
      mime: {
        $startsWith: 'video/',
      },
    };

    const [results, total] = await Promise.all([
      strapi.db.query('plugin::upload.file').findMany({
        where,
        orderBy: { createdAt: 'desc' },
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
      strapi.db.query('plugin::upload.file').count({ where }),
    ]);

    ctx.body = {
      data: results.map(({ id, name, mime, url, thumbnail, createdAt }) => ({
        id,
        name,
        mime,
        url,
        thumbnail,
        createdAt,
      })),
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        pageCount: Math.ceil(total / PAGE_SIZE),
        total,
      },
    };
  },

  async generate(ctx) {
    const file = await strapi.plugin('video-thumbnail').service('thumbnail').generate(ctx.params.id);
    ctx.body = {
      data: {
        id: file.id,
        thumbnail: file.thumbnail,
      },
    };
  },
});
