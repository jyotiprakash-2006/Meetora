import React, { useCallback, useEffect, useRef, useState } from "react";
import io from "socket.io-client";

import { Badge, IconButton, TextField, Button } from "@mui/material";

import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";

import styles from "../styles/videoComponent.module.css";
import server from "../environment";

const iceServers = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

if (import.meta.env.VITE_TURN_URL) {
  const turnServer = { urls: import.meta.env.VITE_TURN_URL };
  if (import.meta.env.VITE_TURN_USERNAME) {
    turnServer.username = import.meta.env.VITE_TURN_USERNAME;
  }
  if (import.meta.env.VITE_TURN_CREDENTIAL) {
    turnServer.credential = import.meta.env.VITE_TURN_CREDENTIAL;
  }
  iceServers.push(turnServer);
}

const peerConfigConnections = {
  iceServers,
};

export default function VideoMeetComponent() {
  const socketRef = useRef(null);
  const socketIdRef = useRef(null);

  const localVideoRef = useRef(null);
  const lobbyVideoRef = useRef(null);

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  const connections = useRef({});
  const candidateQueues = useRef({});

  const remoteVideoRefs = useRef({});
  const localVideoElements = useRef([]);

  const [username, setUsername] = useState("");
  const [askForUsername, setAskForUsername] = useState(true);
  const [connecting, setConnecting] = useState(false);

  const [videoAvailable, setVideoAvailable] = useState(true);
  const [audioAvailable, setAudioAvailable] = useState(true);

  const [video, setVideo] = useState(true);
  const [audio, setAudio] = useState(true);
  const [screen, setScreen] = useState(false);
  const [screenAvailable, setScreenAvailable] = useState(false);

  const [videos, setVideos] = useState([]);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [newMessages, setNewMessages] = useState(0);
  const [showModal, setModal] = useState(false);

  // Keep the latest local stream on every local video element.
  const attachLocalStream = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;

    [
      localVideoRef.current,
      lobbyVideoRef.current,
      ...localVideoElements.current,
    ]
      .filter(Boolean)
      .forEach((element) => {
        if (element.srcObject !== stream) {
          element.srcObject = stream;
        }
      });
  }, []);

  // Attach remote streams to their corresponding video elements.
  const attachRemoteStream = useCallback((socketId, stream) => {
    const element = remoteVideoRefs.current[socketId];

    if (element && element.srcObject !== stream) {
      element.srcObject = stream;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function checkPermissions() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (mounted) {
          setVideoAvailable(false);
          setAudioAvailable(false);
          setScreenAvailable(false);
        }
        return;
      }

      try {
        const camera = await navigator.mediaDevices.getUserMedia({
          video: true,
        });

        if (mounted) setVideoAvailable(true);
        camera.getTracks().forEach((track) => track.stop());
      } catch {
        if (mounted) setVideoAvailable(false);
      }

      try {
        const microphone = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

        if (mounted) setAudioAvailable(true);
        microphone.getTracks().forEach((track) => track.stop());
      } catch {
        if (mounted) setAudioAvailable(false);
      }

      if (mounted) {
        setScreenAvailable(Boolean(navigator.mediaDevices?.getDisplayMedia));
      }
    }

    checkPermissions();

    return () => {
      mounted = false;
    };
  }, []);

  // Lobby camera preview.
  useEffect(() => {
    if (!askForUsername) return;

    let stream;
    let cancelled = false;

    async function startPreview() {
      if (!navigator.mediaDevices?.getUserMedia || (!videoAvailable && !audioAvailable)) {
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoAvailable,
          audio: audioAvailable,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (lobbyVideoRef.current) {
          lobbyVideoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error("Lobby camera error:", error);
      }
    }

    startPreview();

    return () => {
      cancelled = true;

      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [askForUsername, videoAvailable, audioAvailable]);

  // Update all local video elements when the stream changes.
  useEffect(() => {
    attachLocalStream();
  }, [videos, attachLocalStream]);

  const updateRemoteVideo = useCallback((socketId, stream) => {
    setVideos((previous) => {
      const existing = previous.find((item) => item.socketId === socketId);

      if (existing) {
        return previous.map((item) =>
          item.socketId === socketId ? { ...item, stream } : item,
        );
      }

      return [
        ...previous,
        {
          socketId,
          stream,
        },
      ];
    });
  }, []);

  const removePeer = useCallback((socketId) => {
    if (connections.current[socketId]) {
      connections.current[socketId].ontrack = null;
      connections.current[socketId].onicecandidate = null;
      connections.current[socketId].close();

      delete connections.current[socketId];
    }

    delete candidateQueues.current[socketId];
    delete remoteVideoRefs.current[socketId];

    setVideos((previous) =>
      previous.filter((item) => item.socketId !== socketId),
    );
  }, []);

  const sendSignal = useCallback((socketId, payload) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("signal", socketId, JSON.stringify(payload));
    }
  }, []);

  // Create one peer connection for one participant.
  const createPeerConnection = useCallback(
    (socketId) => {
      if (!socketId || socketId === socketIdRef.current) {
        return null;
      }

      if (connections.current[socketId]) {
        return connections.current[socketId];
      }

      const peer = new RTCPeerConnection(peerConfigConnections);

      connections.current[socketId] = peer;
      candidateQueues.current[socketId] = [];

      peer.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(socketId, {
            ice: event.candidate,
          });
        }
      };

      peer.ontrack = (event) => {
        const stream = event.streams?.[0] || new MediaStream([event.track]);

        updateRemoteVideo(socketId, stream);
        attachRemoteStream(socketId, stream);
      };

      peer.onconnectionstatechange = () => {
        if (
          peer.connectionState === "failed" ||
          peer.connectionState === "closed"
        ) {
          removePeer(socketId);
        }
      };

      const localStream = localStreamRef.current;

      if (localStream) {
        localStream.getTracks().forEach((track) => {
          peer.addTrack(track, localStream);
        });
      }

      return peer;
    },
    [sendSignal, updateRemoteVideo, attachRemoteStream, removePeer],
  );

  const flushCandidateQueue = async (socketId, peer) => {
    const queue = candidateQueues.current[socketId] || [];

    candidateQueues.current[socketId] = [];

    for (const candidate of queue) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error("Queued ICE candidate error:", error);
      }
    }
  };

  // Handle incoming SDP and ICE signaling.
  const gotMessageFromServer = useCallback(
    async (fromId, rawMessage) => {
      try {
        const signal =
          typeof rawMessage === "string" ? JSON.parse(rawMessage) : rawMessage;

        let peer = connections.current[fromId];

        if (!peer && signal.sdp) {
          peer = createPeerConnection(fromId);
        }

        if (!peer) return;

        if (signal.sdp) {
          const description = new RTCSessionDescription(signal.sdp);

          await peer.setRemoteDescription(description);

          await flushCandidateQueue(fromId, peer);

          if (description.type === "offer") {
            const answer = await peer.createAnswer();

            await peer.setLocalDescription(answer);

            sendSignal(fromId, {
              sdp: peer.localDescription,
            });
          }
        }

        if (signal.ice) {
          const candidate = new RTCIceCandidate(signal.ice);

          if (peer.remoteDescription?.type) {
            await peer.addIceCandidate(candidate);
          } else {
            if (!candidateQueues.current[fromId]) {
              candidateQueues.current[fromId] = [];
            }

            candidateQueues.current[fromId].push(signal.ice);
          }
        }
      } catch (error) {
        console.error("WebRTC signaling error:", error);
      }
    },
    [createPeerConnection, sendSignal],
  );

  // The newly joined participant creates offers to existing participants.
  const createOfferForPeer = useCallback(
    async (socketId) => {
      try {
        const peer = createPeerConnection(socketId);
        if (!peer) return;

        const offer = await peer.createOffer();

        await peer.setLocalDescription(offer);

        sendSignal(socketId, {
          sdp: peer.localDescription,
        });
      } catch (error) {
        console.error("Offer creation error:", error);
      }
    },
    [createPeerConnection, sendSignal],
  );

  const addMessage = useCallback((data, sender, socketIdSender) => {
    setMessages((previous) => [...previous, { sender, data }]);

    if (socketIdSender !== socketIdRef.current) {
      setNewMessages((previous) => previous + 1);
    }
  }, []);

  const connectToSocketServer = useCallback(() => {
    setConnecting(true);

    const socket = io(server, {
      transports: ["websocket", "polling"],
      withCredentials: true,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socketIdRef.current = socket.id;
      socket.emit("join-call", window.location.pathname || "/");
      setConnecting(false);
    });

    socket.on("connect_error", (error) => {
      console.error("Socket connection error:", error);
      setConnecting(false);
    });

    socket.on("existing-users", (existingUsers = []) => {
      existingUsers.forEach((userId) => {
        createOfferForPeer(userId);
      });
    });

    socket.on("user-joined", (newUserId) => {
      // Existing participants create a peer connection,
      // but do not initiate an offer. The new user initiates it.
      createPeerConnection(newUserId);
    });

    socket.on("signal", gotMessageFromServer);

    socket.on("user-left", (userId) => {
      removePeer(userId);
    });

    socket.on("chat-message", addMessage);
  }, [
    createOfferForPeer,
    createPeerConnection,
    gotMessageFromServer,
    removePeer,
    addMessage,
  ]);

  // Get camera/microphone before connecting to the meeting.
  const joinMeeting = async () => {
    if (!username.trim()) return;

    try {
      setConnecting(true);

      let stream = null;
      if (navigator.mediaDevices?.getUserMedia && (videoAvailable || audioAvailable)) {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoAvailable,
          audio: audioAvailable,
        });
      } else {
        stream = new MediaStream();
      }

      localStreamRef.current = stream;

      stream.getVideoTracks().forEach((track) => {
        track.enabled = video;
      });

      stream.getAudioTracks().forEach((track) => {
        track.enabled = audio;
      });

      if (!stream.getVideoTracks().length) {
        setVideo(false);
      }
      if (!stream.getAudioTracks().length) {
        setAudio(false);
      }

      setAskForUsername(false);
      connectToSocketServer();
    } catch (error) {
      console.error("Unable to access camera or microphone:", error);
      setConnecting(false);
      alert("Please allow camera and microphone permissions.");
    }
  };

  // Camera toggle.
  const handleVideo = () => {
    const nextValue = !video;
    setVideo(nextValue);

    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = nextValue;
    });
  };

  // Microphone toggle.
  const handleAudio = () => {
    const nextValue = !audio;
    setAudio(nextValue);

    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = nextValue;
    });
  };

  // Replace outgoing camera video with screen share.
  const handleScreen = async () => {
    if (!screen) {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });

        screenStreamRef.current = displayStream;

        const screenTrack = displayStream.getVideoTracks()[0];

        Object.values(connections.current).forEach((peer) => {
          const sender = peer
            .getSenders()
            .find((item) => item.track?.kind === "video");

          if (sender) {
            sender.replaceTrack(screenTrack).catch(console.error);
          }
        });

        displayStream.getVideoTracks()[0].onended = () => {
          stopScreenShare();
        };

        setScreen(true);
      } catch (error) {
        console.error("Screen sharing error:", error);
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = async () => {
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());

    screenStreamRef.current = null;

    const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;

    Object.values(connections.current).forEach((peer) => {
      const sender = peer
        .getSenders()
        .find((item) => item.track?.kind === "video");

      if (sender) {
        sender.replaceTrack(cameraTrack).catch(console.error);
      }
    });

    setScreen(false);
  };

  const sendMessage = () => {
    if (!message.trim() || !socketRef.current?.connected) return;

    socketRef.current.emit("chat-message", message, username);
    setMessage("");
  };

  const handleEndCall = () => {
    if (socketRef.current) {
      socketRef.current.emit("leave-call");
      socketRef.current.disconnect();
    }

    Object.values(connections.current).forEach((peer) => {
      peer.ontrack = null;
      peer.onicecandidate = null;
      peer.onconnectionstatechange = null;
      peer.close();
    });

    connections.current = {};
    candidateQueues.current = {};

    screenStreamRef.current?.getTracks().forEach((track) => track.stop());

    localStreamRef.current?.getTracks().forEach((track) => track.stop());

    localStreamRef.current = null;

    window.location.href = "/";
  };

  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }

      Object.values(connections.current).forEach((peer) => {
        peer.ontrack = null;
        peer.onicecandidate = null;
        peer.onconnectionstatechange = null;
        peer.close();
      });

      connections.current = {};
      candidateQueues.current = {};

      screenStreamRef.current?.getTracks().forEach((track) => track.stop());

      localStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const totalParticipants = 1 + videos.length;

  const getGridClass = () => {
    switch (totalParticipants) {
      case 1:
        return styles.count_1;
      case 2:
        return styles.count_2;
      case 3:
        return styles.count_3;
      case 4:
        return styles.count_4;
      case 5:
        return styles.count_5;
      case 6:
        return styles.count_6;
      default:
        return styles.count_many;
    }
  };

  return (
    <div>
      {askForUsername ? (
        <div className={styles.lobbyContainer}>
          <div className={styles.lobbyCard}>
            <h1 className={styles.lobbyTitle}>Meetora</h1>
            <h2 className={styles.lobbySubtitle}>Enter the Meeting Lobby</h2>

            <div className={styles.lobbyPreview}>
              <video
                ref={lobbyVideoRef}
                autoPlay
                muted
                playsInline
                className={styles.lobbyVideo}
              />

              <div className={styles.lobbyPreviewLabel}>Camera Preview</div>
            </div>

            <div className={styles.lobbyInputRow}>
              <TextField
                label="Enter your name"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && joinMeeting()}
                fullWidth
                sx={{
                  backgroundColor: "white",
                  borderRadius: "10px",
                }}
              />

              <Button
                variant="contained"
                onClick={joinMeeting}
                disabled={!username.trim() || connecting}
              >
                {connecting ? "Joining..." : "Join"}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.meetVideoContainer}>
          {connecting && (
            <div className={styles.connectingOverlay}>
              <div className={styles.connectingSpinner}></div>
              <p>Connecting to meeting...</p>
            </div>
          )}

          {/* Top Header Bar */}
          <div className={styles.meetingHeader}>
            <div className={styles.meetingBranding}>
              <span className={styles.logoDot}></span>
              <span className={styles.meetingLogoText}>Meetora</span>
            </div>
            <div className={styles.meetingInfoBadge}>
              <span className={styles.participantCountText}>
                {totalParticipants} {totalParticipants === 1 ? "participant" : "participants"}
              </span>
            </div>
          </div>

          <div className={styles.mainLayout}>
            <div className={styles.videoSection}>
              {/* Responsive Video Grid */}
              <div className={styles.videoGridContainer}>
                <div
                  className={`${styles.videoGrid} ${getGridClass()}`}
                  data-count={totalParticipants}
                >
                  {/* Local Participant Card */}
                  <div className={`${styles.videoCard} ${styles.localCard}`}>
                    <video
                      ref={(element) => {
                        localVideoRef.current = element;
                        localVideoElements.current[0] = element;

                        if (
                          element &&
                          localStreamRef.current &&
                          element.srcObject !== localStreamRef.current
                        ) {
                          element.srcObject = localStreamRef.current;
                        }
                      }}
                      autoPlay
                      muted
                      playsInline
                      className={`${styles.videoElement} ${styles.localVideo}`}
                    />

                    {!video && (
                      <div className={styles.avatarOverlay}>
                        <div className={styles.avatarCircle}>
                          {(username || "You").trim().charAt(0).toUpperCase()}
                        </div>
                      </div>
                    )}

                    {totalParticipants === 1 && (
                      <div className={styles.waitingOverlay}>
                        <span className={styles.waitingDot}></span>
                        Waiting for others to join...
                      </div>
                    )}

                    <div className={styles.participantNameBadge}>
                      {!audio && (
                        <span className={styles.mutedBadgeIcon} title="Microphone muted">
                          <MicOffIcon style={{ fontSize: "12px", color: "#f87171", verticalAlign: "middle" }} />
                        </span>
                      )}
                      <span className={styles.nameText}>
                        {username ? `${username} (You)` : "You"}
                      </span>
                    </div>
                  </div>

                  {/* Remote Participants Cards */}
                  {videos.map((participant, index) => (
                    <div
                      key={participant.socketId}
                      className={`${styles.videoCard} ${styles.remoteCard}`}
                    >
                      <video
                        ref={(element) => {
                          remoteVideoRefs.current[participant.socketId] = element;

                          if (
                            element &&
                            participant.stream &&
                            element.srcObject !== participant.stream
                          ) {
                            element.srcObject = participant.stream;
                          }
                        }}
                        autoPlay
                        playsInline
                        className={styles.videoElement}
                      />

                      <div className={styles.participantNameBadge}>
                        <span className={styles.nameText}>
                          {videos.length > 1
                            ? `Participant ${index + 1}`
                            : "Participant"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fixed Compact Bottom Toolbar */}
              <div className={styles.buttonContainers}>
                <IconButton
                  onClick={handleVideo}
                  className={`${styles.controlBtn} ${!video ? styles.controlBtnOff : ""}`}
                  title={video ? "Turn off camera" : "Turn on camera"}
                >
                  {video ? (
                    <VideocamIcon />
                  ) : (
                    <VideocamOffIcon />
                  )}
                </IconButton>

                <IconButton
                  onClick={handleAudio}
                  className={`${styles.controlBtn} ${!audio ? styles.controlBtnOff : ""}`}
                  title={audio ? "Mute microphone" : "Unmute microphone"}
                >
                  {audio ? (
                    <MicIcon />
                  ) : (
                    <MicOffIcon />
                  )}
                </IconButton>

                {screenAvailable && (
                  <IconButton
                    onClick={handleScreen}
                    className={`${styles.controlBtn} ${screen ? styles.controlBtnActive : ""}`}
                    title={screen ? "Stop sharing screen" : "Share screen"}
                  >
                    {screen ? (
                      <StopScreenShareIcon />
                    ) : (
                      <ScreenShareIcon />
                    )}
                  </IconButton>
                )}

                <IconButton
                  onClick={handleEndCall}
                  className={styles.endCallBtn}
                  title="Leave meeting"
                >
                  <CallEndIcon />
                </IconButton>

                <Badge badgeContent={newMessages} color="error">
                  <IconButton
                    onClick={() => {
                      setModal(!showModal);
                      setNewMessages(0);
                    }}
                    className={`${styles.controlBtn} ${showModal ? styles.controlBtnActive : ""}`}
                    title="Chat"
                  >
                    <ChatIcon />
                  </IconButton>
                </Badge>
              </div>
            </div>

            {/* In-Call Chat Sidebar */}
            {showModal && (
              <div className={styles.chatRoom}>
                <div className={styles.chatHeader}>
                  <h3>💬 In-Call Messages</h3>
                  <IconButton
                    onClick={() => setModal(false)}
                    size="small"
                    className={styles.chatCloseBtn}
                  >
                    ✕
                  </IconButton>
                </div>

                <div className={styles.chattingDisplay}>
                  {messages.length ? (
                    messages.map((item, index) => (
                      <div key={index} className={styles.chatMessage}>
                        <p className={styles.chatSender}>{item.sender}</p>
                        <p className={styles.chatText}>{item.data}</p>
                      </div>
                    ))
                  ) : (
                    <p className={styles.noMessages}>
                      Messages sent here are visible to everyone in the call.
                    </p>
                  )}
                </div>

                <div className={styles.chattingArea}>
                  <TextField
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={(event) =>
                      event.key === "Enter" && sendMessage()
                    }
                    placeholder="Send a message..."
                    fullWidth
                    size="small"
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        backgroundColor: "#1c2538",
                        color: "white",
                        borderRadius: "8px",
                        "& fieldset": {
                          borderColor: "rgba(255, 255, 255, 0.12)",
                        },
                        "&:hover fieldset": {
                          borderColor: "rgba(255, 255, 255, 0.25)",
                        },
                        "&.Mui-focused fieldset": {
                          borderColor: "#6366f1",
                        },
                      },
                      "& .MuiInputBase-input": {
                        color: "white",
                        fontSize: "13px",
                      },
                    }}
                  />

                  <Button
                    variant="contained"
                    onClick={sendMessage}
                    fullWidth
                    disabled={!message.trim()}
                    sx={{
                      mt: 1,
                      backgroundColor: "#4f46e5",
                      textTransform: "none",
                      fontWeight: 600,
                      borderRadius: "8px",
                      "&:hover": {
                        backgroundColor: "#4338ca",
                      },
                      "&.Mui-disabled": {
                        backgroundColor: "rgba(255, 255, 255, 0.12)",
                        color: "rgba(255, 255, 255, 0.3)",
                      },
                    }}
                  >
                    Send
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
