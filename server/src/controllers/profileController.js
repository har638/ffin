import * as profileService from '../services/profileService.js';
import config from '../config.js';

export async function getProfile(req, res, next) {
  try {
    const user = await profileService.getProfile(req.user.userId);
    res.json({
      user,
      requestLink: profileService.buildRequestLink(
        req.user.userId,
        user.requestSlug,
        config.clientUrl
      ),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const user = await profileService.updateProfile(req.user.userId, req.body || {});
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function updatePayment(req, res, next) {
  try {
    const user = await profileService.updatePaymentDetails(req.user.userId, req.body || {});
    res.json({ user, message: 'Payment details saved.' });
  } catch (err) {
    next(err);
  }
}
