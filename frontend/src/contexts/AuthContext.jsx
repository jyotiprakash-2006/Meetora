import axios from "axios";
import { createContext, useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";

export const AuthContext = createContext({});

const client = axios.create({
  baseURL: `${server}/api/v1/users`,
  headers: {
    "Content-Type": "application/json",
  },
});

export const AuthProvider = ({ children }) => {
  const authContext = useContext(AuthContext);

  const [userData, setUserData] = useState(authContext);

  const router = useNavigate();

  // REGISTER USER
  const handleRegister = async (name, username, password) => {
    try {
      const response = await client.post("/register", {
        name,
        username,
        password,
      });

      if (response.status === 201) {
        return response.data.message;
      }

      throw new Error("Registration failed");
    } catch (error) {
      console.error(
        "Registration Error:",
        error.response?.data || error.message,
      );
      throw error;
    }
  };

  // LOGIN USER
  const handleLogin = async (username, password) => {
    try {
      const response = await client.post("/login", {
        username,
        password,
      });

      if (response.status === 200 && response.data.token) {
        // Save authentication token
        localStorage.setItem("token", response.data.token);

        // Save user information
        setUserData(response.data.user || { username });

        // Redirect to home
        router("/home");

        return response.data;
      } else {
        throw new Error("Login failed");
      }
    } catch (error) {
      console.error("Login Error:", error.response?.data || error.message);

      throw error;
    }
  };

  // GET USER MEETING HISTORY
  const getHistoryOfUser = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login first");
      }

      const response = await client.get("/get_all_activity", {
        params: { token },
      });

      return response.data;
    } catch (error) {
      console.error("History Error:", error);
      throw error;
    }
  };

  // ADD MEETING TO HISTORY
  const addToUserHistory = async (meetingCode) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login first");
      }

      const response = await client.post("/add_to_activity", {
        token,
        meeting_code: meetingCode,
      });

      return response.data;
    } catch (error) {
      console.error("Add History Error:", error);
      throw error;
    }
  };

  const data = {
    userData,
    setUserData,
    addToUserHistory,
    getHistoryOfUser,
    handleRegister,
    handleLogin,
  };

  return <AuthContext.Provider value={data}>{children}</AuthContext.Provider>;
};
