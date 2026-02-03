import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { Link } from "react-router-dom";
import "./Styles/Users.css";

export default function Users() {
  const [profiles, setProfiles] = useState([]);
  const [meId, setMeId] = useState("");
  const [friendProcess, setFriendProcess] = useState([]);
  const [friendTrue, setFriendTrue] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserEmail, setCurrentUserEmail] = useState("");

  //получаем наш id
  useEffect(() => {
    async function loadData() {
      const { data } = await supabase.auth.getUser();
      setMeId(data?.user?.id ?? null);
      setCurrentUserEmail(data?.user?.email ?? "");
    }
    loadData();
  }, []);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      const { data } = await supabase.from("profiles").select("id, email");
      setProfiles(data || []);
      setIsLoading(false);
    }
    load();
  }, []);

  // Кто уже в друзьях
  useEffect(() => {
    async function loadFriends() {
      if (!meId) {
        return;
      }
      const { data } = await supabase
        .from("friendship")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${meId}, addressee_id.eq.${meId}`)
        .eq("status", true);

      setFriendTrue(data || []);
    }
    loadFriends();
  }, [meId]);

  // Кто отправил заявку в друзья
  useEffect(() => {
    if (!meId) return;

    async function loadData() {
      const { data } = await supabase
        .from("friendship")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${meId}, addressee_id.eq.${meId}`)
        .eq("status", false);

      setFriendProcess(data || []);
    }
    loadData();
  }, [meId]);

  async function sendFriendRequest(addressee_id) {
    if (!meId) return;

    const { data } = await supabase
      .from("friendship")
      .insert([
        {
          requester_id: meId,
          addressee_id: addressee_id,
          status: false,
        },
      ])
      .select();
    if (data) {
      setFriendProcess((prev) => [...prev, data[0]]);
    } else {
      alert("Ошибка получения data в sendFriendRequest");
    }
  }

  // Принять заявку в друзья
  async function acceptFriendRequest(requestId) {
    const { data } = await supabase
      .from("friendship")
      .update({ status: true })
      .eq("id", requestId)
      .select();

    if (data) {
      setFriendProcess((prev) => prev.filter((item) => item.id != requestId));
      setFriendTrue((prev) => [...prev, data[0]]);
    }
  }

  // Отклонить заявку в друзья
  async function rejectFriendRequest(requestId) {
    await supabase.from("friendship").delete().eq("id", requestId);
    setFriendProcess((prev) => prev.filter((item) => item.id != requestId));
  }

  function getFriendStatus(targetUserId) {
    if (!targetUserId || !meId) return "none";

    // Безопасная проверка на друзей
    const isFriend = friendTrue?.some(
      (item) =>
        item?.requester_id === targetUserId ||
        item?.addressee_id === targetUserId,
    );
    if (isFriend) return "friend";

    // Безопасная проверка исходящих заявок
    const myRequest = friendProcess?.find(
      (item) =>
        item?.requester_id === meId && item?.addressee_id === targetUserId,
    );
    if (myRequest) return "request_sent";

    // Безопасная проверка входящих заявок
    const theirRequest = friendProcess?.find(
      (item) =>
        item?.requester_id === targetUserId && item?.addressee_id === meId,
    );
    if (theirRequest) return "request_received";

    return "none";
  }

  function getRequestId(targetUserId) {
    // Находим ID заявки для входящих запросов
    const theirRequest = friendProcess?.find(
      (item) =>
        item?.requester_id === targetUserId && item?.addressee_id === meId,
    );
    return theirRequest?.id;
  }

  // Generate avatar from email
  const getAvatarLetter = (email) => {
    return email ? email.charAt(0).toUpperCase() : "U";
  };

  // Calculate stats
  const totalFriends = friendTrue?.length || 0;
  const pendingRequests =
    friendProcess?.filter((item) => item?.addressee_id === meId).length || 0;

  // Filter out current user from profiles
  const filteredProfiles = profiles.filter((profile) => profile.id !== meId);

  if (isLoading) {
    return (
      <div className="users-container">
        <div className="users-loading">
          <div className="loading-spinner"></div>
          <p className="loading-text">Загрузка пользователей...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="users-container">
      <div className="users-header">
        <h2>Пользователи</h2>
        <p className="users-subtitle">Найдите друзей и начните общение</p>

        {currentUserEmail && (
          <div className="current-user-info">
            <div className="current-user-card">
              <div className="current-user-avatar">
                {getAvatarLetter(currentUserEmail)}
              </div>
              <div className="current-user-details">
                <h3>Ваш профиль</h3>
                <p>{currentUserEmail}</p>
                <div className="current-user-stats">
                  <span>Друзья: {totalFriends}</span>
                  <span>Заявок: {pendingRequests}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="users-stats">
        <div className="stat-item">
          <span className="stat-number">{filteredProfiles.length}</span>
          <span className="stat-label">Других пользователей</span>
        </div>
        <div className="stat-item">
          <span className="stat-number">{totalFriends}</span>
          <span className="stat-label">Друзей</span>
        </div>
        <div className="stat-item">
          <span className="stat-number">{pendingRequests}</span>
          <span className="stat-label">Заявок</span>
        </div>
      </div>

      {filteredProfiles.length === 0 ? (
        <div className="users-empty">
          <p>Других пользователей не найдено</p>
        </div>
      ) : (
        <ul className="users-list">
          {filteredProfiles.map((element, index) => {
            const friendStatus = getFriendStatus(element.id);

            return (
              <li
                key={element.id}
                className={`user-item ${
                  friendStatus === "friend" ? "friend-item" : ""
                }`}>
                <div className="user-avatar">
                  {getAvatarLetter(element.email)}
                </div>
                <div className="status-indicator"></div>
                <div className="user-info">
                  <h3 className="user-email">
                    <Link to={`/chat/${element.id}`}>{element.email}</Link>
                  </h3>
                  <p className="user-id">ID: {element.id.substring(0, 8)}...</p>
                  <div className="user-badges">
                    <span className="badge badge-online">Online</span>
                    {index < 3 && <span className="badge badge-new">New</span>}
                    {friendStatus === "friend" && (
                      <span className="badge badge-friend">Друг</span>
                    )}
                  </div>
                </div>
                <div className="user-actions">
                  {element.id !== meId && (
                    <>
                      {friendStatus === "none" && (
                        <button
                          className="btn-add"
                          onClick={() => {
                            sendFriendRequest(element.id);
                          }}>
                          Добавить в друзья
                        </button>
                      )}

                      {friendStatus === "request_sent" && (
                        <button className="btn-pending" disabled>
                          Заявка отправлена
                        </button>
                      )}

                      {friendStatus === "request_received" && (
                        <div className="request-actions">
                          <button
                            className="btn-accept"
                            onClick={() => {
                              const requestId = getRequestId(element.id);
                              if (requestId) {
                                acceptFriendRequest(requestId);
                              }
                            }}>
                            Принять заявку
                          </button>
                          <button
                            className="btn-reject"
                            onClick={() => {
                              const requestId = getRequestId(element.id);
                              if (requestId) {
                                rejectFriendRequest(requestId);
                              }
                            }}>
                            Отклонить заявку
                          </button>
                        </div>
                      )}

                      {friendStatus === "friend" && (
                        <div className="friend-actions">
                          <button className="btn-friend">В друзьях</button>
                        </div>
                      )}
                    </>
                  )}

                  {element.id === meId && (
                    <div className="self-indicator">
                      <span>Это вы</span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
