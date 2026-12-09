import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import Card from "@mui/material/Card";
import Box from "@mui/material/Box";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import HomeIcon from "@mui/icons-material/Home";
import { IconButton } from "@mui/material";

export default function History() {
  const { getHistoryOfUser } = useContext(AuthContext);

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);

  const routeTo = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const fetchHistory = async () => {
      try {
        const history = await getHistoryOfUser();

        if (isMounted) {
          setMeetings(Array.isArray(history) ? history : []);
        }
      } catch (error) {
        console.error("Failed to fetch meeting history:", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      isMounted = false;
    };
  }, [getHistoryOfUser]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
      return "Invalid date";
    }

    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
  };

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 900, mx: "auto" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
        <IconButton aria-label="Back to home" onClick={() => routeTo("/home")}>
          <HomeIcon />
        </IconButton>

        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Meeting History
        </Typography>
      </Box>

      {loading ? (
        <Typography color="text.secondary">
          Loading meeting history...
        </Typography>
      ) : meetings.length !== 0 ? (
        <Box sx={{ display: "grid", gap: 2 }}>
          {meetings.map((e, i) => (
            <Card key={e._id || i} variant="outlined">
              <CardContent>
                <Typography
                  sx={{ fontSize: 14, wordBreak: "break-word" }}
                  color="text.secondary"
                  gutterBottom
                >
                  Code: {e.meetingCode}
                </Typography>

                <Typography sx={{ mb: 1.5 }} color="text.secondary">
                  Date: {formatDate(e.date)}
                </Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <Typography color="text.secondary">No meetings found yet.</Typography>
      )}
    </Box>
  );
}
