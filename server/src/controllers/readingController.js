import {
  createReading,
  deleteReading,
  getReadingById,
  listReadings,
  updateReading,
} from '../services/readingService.js';

export async function getReadings(req, res) {
  try {
    const data = await listReadings(req.user.id, {
      date: req.query.date,
      from: req.query.from,
      to: req.query.to,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.status(200).json({
      message: 'Readings fetched successfully.',
      ...data,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch readings.',
    });
  }
}

export async function getReading(req, res) {
  try {
    const reading = await getReadingById(req.user.id, req.params.id);
    return res.status(200).json({
      message: 'Reading fetched successfully.',
      reading,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch reading.',
    });
  }
}

export async function addReading(req, res) {
  try {
    const reading = await createReading(req.user.id, req.body ?? {});
    return res.status(201).json({
      message: 'Reading added successfully.',
      reading,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not add reading.',
    });
  }
}

export async function editReading(req, res) {
  try {
    const reading = await updateReading(req.user.id, req.params.id, req.body ?? {});
    return res.status(200).json({
      message: 'Reading updated successfully.',
      reading,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not update reading.',
    });
  }
}

export async function removeReading(req, res) {
  try {
    const deleted = await deleteReading(req.user.id, req.params.id);
    return res.status(200).json({
      message: 'Reading deleted successfully.',
      deleted,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not delete reading.',
    });
  }
}
