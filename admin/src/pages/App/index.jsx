import { useEffect, useState } from 'react';
import { Alert, Badge, Box, Button, EmptyStateLayout, Flex, Grid, Loader, Typography } from '@strapi/design-system';
import { ArrowClockwise, ArrowLeft, ArrowRight, ExternalLink, Images, Play } from '@strapi/icons';
import { Layouts, Page, useFetchClient } from '@strapi/strapi/admin';

const App = () => {
  const { get, post } = useFetchClient();
  const [videos, setVideos] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageCount: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadVideos = async (page = pagination.page) => {
    setLoading(true);
    setError('');
    try {
      const response = await get(`/video-thumbnail/videos?page=${page}`);
      setVideos(response.data.data);
      setPagination(response.data.pagination);
    } catch (loadError) {
      setError(loadError.message || 'Could not load videos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVideos(1);
  }, []);

  const generateThumbnail = async (video) => {
    setWorkingId(video.id);
    setError('');
    setNotice('');
    try {
      const response = await post(`/video-thumbnail/videos/${video.id}/thumbnail`);
      setVideos((currentVideos) =>
        currentVideos.map((item) =>
          item.id === video.id ? { ...item, thumbnail: response.data.data.thumbnail } : item
        )
      );
      setNotice(`Thumbnail created for ${video.name}.`);
    } catch (generateError) {
      setError(generateError.message || `Could not create a thumbnail for ${video.name}.`);
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <Page.Main>
      <Page.Title>Video thumbnails</Page.Title>
      <Layouts.Header
        title="Video thumbnails"
        subtitle="Preview generated thumbnails and create or recreate them for videos in your Media Library."
      />
      <Layouts.Content>
        <Flex direction="column" alignItems="stretch" gap={5}>
          <Flex justifyContent="space-between" alignItems="center">
            <Typography variant="delta">
              {loading ? 'Loading videos' : `${pagination.total} videos`}
            </Typography>
            {!loading && (
              <Button
                variant="tertiary"
                size="S"
                startIcon={<ArrowClockwise />}
                loading={loading}
                onClick={() => loadVideos()}
              >
                Refresh
              </Button>
            )}
          </Flex>

          {error && (
            <Alert variant="danger" title="Something went wrong" closeLabel="Dismiss error">
              {error}
            </Alert>
          )}
          {notice && (
            <Alert variant="success" title="Thumbnail updated" closeLabel="Dismiss notification">
              {notice}
            </Alert>
          )}

          {loading ? (
            <Flex justifyContent="center" padding={8}>
              <Loader>Loading videos</Loader>
            </Flex>
          ) : videos.length === 0 ? (
            <EmptyStateLayout
              icon={<Images width="6rem" />}
              content="Uploaded videos will appear here. Thumbnails are generated automatically when possible."
              hasRadius
              shadow="tableShadow"
            />
          ) : (
            <Grid.Root
              gridCols={3}
              gap={4}
              style={{
                alignItems: 'stretch',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
              }}
            >
              {videos.map((video) => (
                <Grid.Item key={video.id} col={1}>
                  <Flex
                    background="neutral0"
                    borderColor="neutral200"
                    borderRadius="4px"
                    borderStyle="solid"
                    borderWidth="1px"
                    direction="column"
                    alignItems="stretch"
                    overflow="hidden"
                    shadow="tableShadow"
                    height="100%"
                  >
                    <Box
                      background="neutral100"
                      height="180px"
                      position="relative"
                      width="100%"
                      style={{ aspectRatio: '16 / 9' }}
                    >
                      {video.thumbnail ? (
                        <img
                          src={video.thumbnail}
                          alt={`Thumbnail preview for ${video.name}`}
                          style={{
                            display: 'block',
                            height: '100%',
                            objectFit: 'cover',
                            width: '100%',
                          }}
                        />
                      ) : (
                        <Flex
                          alignItems="center"
                          direction="column"
                          gap={2}
                          height="100%"
                          justifyContent="center"
                        >
                          <Play width="2rem" fill="neutral500" />
                          <Typography variant="pi" textColor="neutral600">
                            No thumbnail yet
                          </Typography>
                        </Flex>
                      )}
                    </Box>
                    <Flex direction="column" alignItems="stretch" gap={3} padding={4}>
                      <Flex alignItems="flex-start" justifyContent="space-between" gap={2}>
                        <Box minWidth={0}>
                          <Typography
                            variant="delta"
                            tag="h2"
                            textColor="neutral800"
                            ellipsis
                          >
                            {video.name}
                          </Typography>
                          <Typography variant="pi" textColor="neutral600">
                            {video.mime}
                          </Typography>
                        </Box>
                        <Badge variant={video.thumbnail ? 'success' : 'neutral'}>
                          {video.thumbnail ? 'Ready' : 'Missing'}
                        </Badge>
                      </Flex>
                      <Flex justifyContent="space-between" alignItems="center" gap={2}>
                        <Button
                          as="a"
                          href={video.url}
                          target="_blank"
                          rel="noreferrer"
                          variant="tertiary"
                          size="S"
                          endIcon={<ExternalLink />}
                        >
                          Open video
                        </Button>
                        <Button
                          type="button"
                          size="S"
                          loading={workingId === video.id}
                          disabled={workingId !== null}
                          onClick={() => generateThumbnail(video)}
                        >
                          {video.thumbnail ? 'Recreate' : 'Generate'}
                        </Button>
                      </Flex>
                    </Flex>
                  </Flex>
                </Grid.Item>
              ))}
            </Grid.Root>
          )}

          {!loading && pagination.pageCount > 1 && (
            <Flex alignItems="center" justifyContent="center" gap={3}>
              <Button
                type="button"
                variant="tertiary"
                size="S"
                startIcon={<ArrowLeft />}
                disabled={pagination.page <= 1}
                onClick={() => loadVideos(pagination.page - 1)}
              >
                Previous
              </Button>
              <Typography variant="pi" textColor="neutral600">
                Page {pagination.page} of {pagination.pageCount}
              </Typography>
              <Button
                type="button"
                variant="tertiary"
                size="S"
                endIcon={<ArrowRight />}
                disabled={pagination.page >= pagination.pageCount}
                onClick={() => loadVideos(pagination.page + 1)}
              >
                Next
              </Button>
            </Flex>
          )}
        </Flex>
      </Layouts.Content>
    </Page.Main>
  );
};

export default App;
