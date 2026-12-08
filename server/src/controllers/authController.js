import {
  getUserById,
  loginUser,
  registerUser,
} from '../services/authService.js';

export async function register(req, res) {
  try {
    const data = await registerUser(req.body ?? {});
    return res.status(201).json({
      message: 'User registered successfully.',
      ...data,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Registration failed.',
    });
  }
}

export async function login(req, res) {
  try {
    const data = await loginUser(req.body ?? {});
    return res.status(200).json({
      message: 'Login successful.',
      ...data,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Login failed.',
    });
  }
}

export async function me(req, res) {
  try {
    const user = await getUserById(req.user.id);
    return res.status(200).json({
      message: 'Authenticated user.',
      user,
    });
  } catch (error) {
    console.log(error);
    return res.status(error.status || 400).json({
      error: error.message || 'Could not fetch user.',
    });
  }
}
