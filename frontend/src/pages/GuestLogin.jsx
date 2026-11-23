import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import GroupsIcon from "@mui/icons-material/Groups";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";

const defaultTheme = createTheme();

export default function GuestLogin() {
    const [displayName, setDisplayName] = React.useState("");
    const [meetingCode, setMeetingCode] = React.useState("");
    const [error, setError] = React.useState("");

    const navigate = useNavigate();

    const handleJoin = () => {
        setError("");
        if (!displayName.trim()) {
            setError("Display name is required.");
            return;
        }
        if (!meetingCode.trim()) {
            setError("Meeting code is required.");
            return;
        }
        navigate(`/${meetingCode.trim()}`);
    };

    return (
        <ThemeProvider theme={defaultTheme}>
            <Grid container component="main" sx={{ height: "100vh" }}>
                <CssBaseline />

                {/* Decorative image side */}
                <Grid
                    item
                    xs={false}
                    sm={4}
                    md={7}
                    sx={{
                        backgroundImage: "url(/background.png)",
                        backgroundRepeat: "no-repeat",
                        backgroundColor: (t) =>
                            t.palette.mode === "light"
                                ? t.palette.grey[50]
                                : t.palette.grey[900],
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                    }}
                />

                {/* Guest login form */}
                <Grid item xs={12} sm={8} md={5} component={Paper} elevation={6} square>
                    <Box
                        sx={{
                            my: 8,
                            mx: 4,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                        }}
                    >
                        <Avatar sx={{ m: 1, bgcolor: "primary.main" }}>
                            <GroupsIcon />
                        </Avatar>

                        <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
                            Join as Guest
                        </Typography>

                        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: "center" }}>
                            No account needed — enter a name and meeting code to join.
                        </Typography>

                        <Box component="form" noValidate sx={{ width: "100%" }}>
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="displayName"
                                label="Display Name"
                                name="displayName"
                                autoFocus
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                            />

                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="meetingCode"
                                label="Meeting Code"
                                name="meetingCode"
                                value={meetingCode}
                                onChange={(e) => setMeetingCode(e.target.value)}
                                onKeyDown={(e) => { if (e.key === "Enter") handleJoin(); }}
                            />

                            {error && (
                                <Typography color="error" variant="body2" sx={{ mt: 1 }}>
                                    {error}
                                </Typography>
                            )}

                            <Button
                                type="button"
                                fullWidth
                                variant="contained"
                                sx={{
                                    mt: 3,
                                    mb: 2,
                                    borderRadius: 2,
                                    py: 1.2,
                                    fontWeight: 700,
                                    textTransform: "none",
                                    fontSize: "1rem",
                                }}
                                onClick={handleJoin}
                            >
                                Join as Guest
                            </Button>

                            <Button
                                fullWidth
                                variant="text"
                                startIcon={<ArrowBackIcon />}
                                sx={{ textTransform: "none", color: "text.secondary" }}
                                onClick={() => navigate("/")}
                            >
                                Back to Home
                            </Button>
                        </Box>
                    </Box>
                </Grid>
            </Grid>
        </ThemeProvider>
    );
}
