import {
  getAssignedPatientReports,
  listAssignedPatients,
} from '../services/doctorService.js';

export async function getPatients(req, res) {
  try {
    const patients = await listAssignedPatients(req.user.id);
    return res.status(200).json({
      message: 'Assigned patients fetched successfully.',
      patients,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch assigned patients.',
    });
  }
}

export async function getPatientReports(req, res) {
  try {
    const data = await getAssignedPatientReports(
      req.user.id,
      req.params.patientId,
      req.query.date
    );
    return res.status(200).json({
      message: 'Patient reports fetched successfully.',
      ...data,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch patient reports.',
    });
  }
}
