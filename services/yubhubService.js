const axios = require('axios');

const YUBHUB_BASE_URL = 'https://api.yubhub.co/search';

exports.searchJobs = async (role, location = '') => {
  try {
    const params = {
      q: role,
      country: 'US',
      page: 1,
      perPage: 20
    };

    if (location) {
      if (location.toLowerCase() === 'remote') {
        params.arrangement = 'remote';
      } else {
        params.city = location;
      }
    }

    const response = await axios.get(YUBHUB_BASE_URL, { params, timeout: 10000 });

    return response.data;
  } catch (error) {
    console.error(
      'YubHub API error:',
      error.response?.data || error.message
    );

    throw new Error('Unable to retrieve jobs from YubHub');
  }
};
