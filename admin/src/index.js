import { Images } from '@strapi/icons';
import pluginId from './pluginId';

const admin = {
  register(app) {
    app.addMenuLink({
      to: `plugins/${pluginId}`,
      icon: Images,
      intlLabel: {
        id: `${pluginId}.plugin.name`,
        defaultMessage: 'Video thumbnails',
      },
      Component: async () => {
        const { default: Page } = await import('./pages/App/index.jsx');
        return { default: Page };
      },
      permissions: [],
      position: 5,
    });

    app.registerPlugin({
      id: pluginId,
      name: 'Video thumbnails',
    });
  },
};

export default admin;
