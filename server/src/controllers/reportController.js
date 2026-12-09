import { getReportsForDate } from '../services/reportService.js';

export async function getReports(req, res) {
  try {
    const data = await getReportsForDate(req.user.id, req.query.date);
    return res.status(200).json({
      message: 'Reports fetched successfully.',
      ...data,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch reports.',
    });
  }
}

export async function getDailyReport(req, res) {
  try {
    const data = await getReportsForDate(req.user.id, req.query.date);
    return res.status(200).json({
      message: 'Daily report fetched successfully.',
      selectedDate: data.selectedDate,
      report: data.reports.daily,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch daily report.',
    });
  }
}

export async function getMonthToDateReport(req, res) {
  try {
    const data = await getReportsForDate(req.user.id, req.query.date);
    return res.status(200).json({
      message: 'Month-to-date report fetched successfully.',
      selectedDate: data.selectedDate,
      report: data.reports.monthToDate,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch month-to-date report.',
    });
  }
}

export async function getMonthlyReport(req, res) {
  try {
    const data = await getReportsForDate(req.user.id, req.query.date);
    return res.status(200).json({
      message: 'Monthly report fetched successfully.',
      selectedDate: data.selectedDate,
      report: data.reports.monthly,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch monthly report.',
    });
  }
}
