import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import OpenedGroup from "./OpenedGroup";
import "./Styles/groups-css.css";
import "./Styles/Groups.css";

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [myGroups, setMyGroups] = useState([]);
  const [userId, setUserId] = useState(null);
  const [titleGroup, setTitleGroup] = useState("");
  const [descriptionGroup, setDescriptionGroup] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Получение ID пользователя
  useEffect(() => {
    async function getUserId() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error) {
          console.error("Error getting user:", error);
          setError("Ошибка авторизации");
        } else {
          setUserId(data?.user?.id || null);
        }
      } catch (error) {
        console.error("Error in getUserId:", error);
        setUserId(null);
      }
    }
    getUserId();
  }, []);

  // Загрузка групп
  useEffect(() => {
    async function loadGroups() {
      try {
        setLoading(true);
        setError(null);

        // Загружаем все группы из таблицы "groups"
        const { data: allGroups, error: groupsError } = await supabase
          .from("groups")
          .select("*")
          .order("created_at", { ascending: false });

        if (groupsError) throw groupsError;

        if (allGroups) {
          setGroups(allGroups);
        }

        // Загружаем группы пользователя, если он авторизован
        if (userId) {
          // Из таблицы "groupMembers" - используем memberId вместо userId
          const { data: memberships, error: membersError } = await supabase
            .from("groupMembers")
            .select("groupId")
            .eq("memberId", userId); // Исправлено: memberId вместо userId

          if (membersError) throw membersError;

          if (memberships && memberships.length > 0) {
            const groupIds = memberships.map((m) => m.groupId);
            const { data: userGroups, error: userGroupsError } = await supabase
              .from("groups")
              .select("*")
              .in("id", groupIds);

            if (userGroupsError) throw userGroupsError;

            if (userGroups) {
              setMyGroups(userGroups);
            }
          }
        }
      } catch (error) {
        console.error("Error loading groups:", error);
        setError("Ошибка загрузки групп: " + error.message);
      } finally {
        setLoading(false);
      }
    }

    loadGroups();
  }, [userId]);

  // Создание группы
  async function createGroupBD() {
    if (!titleGroup.trim() || !descriptionGroup.trim()) {
      alert("Пожалуйста, заполните все поля");
      return;
    }

    if (!userId) {
      alert("Пользователь не авторизован");
      return;
    }

    try {
      setError(null);

      // Создаем группу в таблице "groups"
      const { data: newGroup, error: createError } = await supabase
        .from("groups")
        .insert({
          name: titleGroup,
          description: descriptionGroup,
          creatorId: userId,
        })
        .select()
        .single();

      if (createError) throw createError;

      if (newGroup) {
        // Добавляем создателя в участники группы - используем memberId
        const { error: memberError } = await supabase
          .from("groupMembers")
          .insert({
            groupId: newGroup.id,
            memberId: userId, // Исправлено: memberId вместо userId
            role: "admin",
          });

        if (memberError) throw memberError;

        // Обновляем локальные состояния
        setGroups((prev) => [newGroup, ...prev]);
        setMyGroups((prev) => [newGroup, ...prev]);

        // Сбрасываем форму
        cancelCreating();

        alert("Группа успешно создана!");
      }
    } catch (error) {
      console.error("Error creating group:", error);
      setError("Ошибка при создании группы: " + error.message);
    }
  }

  // Вступление в группу
  async function joinGroup(groupId, groupName) {
    if (!userId) {
      alert("Пожалуйста, авторизуйтесь");
      return;
    }

    try {
      setError(null);

      // Проверяем, состоит ли уже пользователь в группе - используем memberId
      const { data: existingMembership, error: checkError } = await supabase
        .from("groupMembers")
        .select("id")
        .eq("groupId", groupId)
        .eq("memberId", userId); // Исправлено: memberId вместо userId

      if (checkError) {
        console.error("Check membership error:", checkError);
        throw checkError;
      }

      // Проверяем, есть ли уже запись
      if (existingMembership && existingMembership.length > 0) {
        alert("Вы уже состоите в этой группе");
        return;
      }

      // Вступаем в группу - используем memberId
      const { error: joinError } = await supabase.from("groupMembers").insert({
        groupId: groupId,
        memberId: userId, // Исправлено: memberId вместо userId
        role: "member",
      });

      if (joinError) throw joinError;

      // Находим группу для обновления списков
      const groupToAdd = groups.find((g) => g.id === groupId);
      if (groupToAdd) {
        setMyGroups((prev) => {
          if (!prev.some((g) => g.id === groupId)) {
            return [groupToAdd, ...prev];
          }
          return prev;
        });
      }

      alert(`Вы успешно вступили в группу "${groupName}"`);
    } catch (error) {
      console.error("Error joining group:", error);
      setError("Ошибка при вступлении в группу: " + error.message);
    }
  }

  // Покидание группы
  async function leaveGroup(groupId, groupName) {
    if (
      !window.confirm(`Вы уверены, что хотите покинуть группу "${groupName}"?`)
    ) {
      return;
    }

    try {
      setError(null);

      const { error: leaveError } = await supabase
        .from("groupMembers")
        .delete()
        .eq("groupId", groupId)
        .eq("memberId", userId); // Исправлено: memberId вместо userId

      if (leaveError) throw leaveError;

      // Удаляем группу из списка "Мои группы"
      setMyGroups((prev) => prev.filter((g) => g.id !== groupId));

      alert(`Вы покинули группу "${groupName}"`);
    } catch (error) {
      console.error("Error leaving group:", error);
      setError("Ошибка при выходе из группы: " + error.message);
    }
  }

  // Открытие группы для просмотра
  function openGroup(group) {
    setSelectedGroup(group);
  }

  // Закрытие открытой группы
  function closeGroup() {
    setSelectedGroup(null);
  }

  function createGroup() {
    setIsCreating(true);
  }

  function cancelCreating() {
    setIsCreating(false);
    setTitleGroup("");
    setDescriptionGroup("");
  }

  const formatDate = (dateString) => {
    try {
      return new Date(dateString).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch (e) {
      return "Дата не указана";
    }
  };

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="groups-container">
        <div className="error-message">
          <h3>Произошла ошибка</h3>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            Обновить страницу
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="groups-container">
      {isCreating ? (
        <div className="create-group-form">
          <div className="form-header">
            <h3>Создание новой группы</h3>
            <button className="close-form-btn" onClick={cancelCreating}>
              ×
            </button>
          </div>
          <div className="form-inputs">
            <div className="form-group">
              <label className="form-label">Название группы</label>
              <input
                className="form-input"
                type="text"
                value={titleGroup}
                onChange={(e) => setTitleGroup(e.target.value)}
                placeholder="Введите название группы"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Описание группы</label>
              <textarea
                className="form-input"
                value={descriptionGroup}
                onChange={(e) => setDescriptionGroup(e.target.value)}
                placeholder="Опишите, о чем будет ваша группа"
                rows="3"
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="cancel-btn" onClick={cancelCreating}>
              Отмена
            </button>
            <button className="submit-btn" onClick={createGroupBD}>
              Создать группу
            </button>
          </div>
        </div>
      ) : (
        <div className="groups-header">
          <h2>Группы сообщества</h2>
          <button className="create-group-btn" onClick={createGroup}>
            Создать группу
          </button>
        </div>
      )}

      <div className="my-groups-section">
        <h3 className="section-title">Мои группы</h3>
        <div className="my-groups-list">
          {myGroups.length === 0 ? (
            <div className="empty-groups-message">
              Вы пока не состоите ни в одной группе. Присоединяйтесь к группам
              ниже!
            </div>
          ) : (
            myGroups.map((group) => (
              <div
                key={group.id}
                className="group-card"
                onClick={() => openGroup(group)}>
                <div className="group-header">
                  <div className="group-date">
                    {formatDate(group.created_at)}
                  </div>
                </div>
                <div className="group-content">
                  <h3 className="group-title">{group.name}</h3>
                  <p className="group-description">{group.description}</p>
                  <div className="group-actions">
                    <button
                      className="leave-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        leaveGroup(group.id, group.name);
                      }}>
                      Покинуть группу
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="all-groups-section">
        <h3 className="section-title">Все группы соцсети</h3>
        <div className="groups-grid">
          {groups.map((group) => {
            const isMember = myGroups.some((g) => g.id === group.id);

            return (
              <div
                key={group.id}
                className="group-card"
                onClick={() => openGroup(group)}>
                <div className="group-header">
                  <div className="group-date">
                    {formatDate(group.created_at)}
                  </div>
                </div>
                <div className="group-content">
                  <h3 className="group-title">{group.name}</h3>
                  <p className="group-description">{group.description}</p>
                  <div className="group-actions">
                    {isMember ? (
                      <button
                        className="leave-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          leaveGroup(group.id, group.name);
                        }}>
                        Покинуть группу
                      </button>
                    ) : (
                      <button
                        className="join-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          joinGroup(group.id, group.name);
                        }}>
                        Вступить в группу
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="group-open-section">
        {selectedGroup ? (
          <div className="opened-group-container">
            <button className="close-group-btn" onClick={closeGroup}>
              ← Назад к группам
            </button>
            <div className="selected-group-info">
              <h2>{selectedGroup.name}</h2>
              <p>{selectedGroup.description}</p>
              <OpenedGroup groupId={selectedGroup.id} />
            </div>
          </div>
        ) : (
          <div className="group-open-placeholder">
            Выберите группу, чтобы увидеть ее содержимое
          </div>
        )}
      </div>
    </div>
  );
}
