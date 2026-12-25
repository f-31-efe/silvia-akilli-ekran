extends Node

signal auth_changed(is_authenticated: bool)
signal data_changed
signal connection_changed(is_online: bool)
signal status_message(message: String, is_error: bool)
signal command_finished(command_id: String)
signal release_changed(release: Dictionary)

const CONFIG_PATH := "user://config.cfg"
var api_base_url := ""
var anon_key := ""
var school_id := ""
var access_token := ""
var user_email := ""
var devices: Array = []
var state_row: Dictionary = {}
var commands: Array = []
var latest_release: Dictionary = {}
var is_online := false
var is_loading := false
var refresh_seconds := 15
var last_updated_unix := 0
var last_error := ""
var api: Node
var github: Node
var refresh_timer: Timer

func _ready() -> void:
    api = load("res://scripts/api/supabase_client.gd").new()
    add_child(api)
    api.realtime_changed.connect(_on_realtime_changed)
    api.connection_state_changed.connect(func(value: bool):
        is_online = value
        connection_changed.emit(value)
    )
    github = load("res://scripts/api/github_client.gd").new()
    add_child(github)
    github.release_loaded.connect(func(value: Dictionary):
        latest_release = value
        release_changed.emit(value)
    )
    refresh_timer = Timer.new()
    refresh_timer.wait_time = refresh_seconds
    refresh_timer.timeout.connect(_on_refresh_timeout)
    add_child(refresh_timer)
    _load_config()

func _load_config() -> void:
    var cfg := ConfigFile.new()
    if cfg.load(CONFIG_PATH) != OK:
        return
    api_base_url = str(cfg.get_value("connection", "url", ""))
    anon_key = str(cfg.get_value("connection", "anon_key", ""))
    school_id = str(cfg.get_value("connection", "school_id", ""))
    refresh_seconds = int(cfg.get_value("settings", "refresh_seconds", 15))
    refresh_timer.wait_time = refresh_seconds

func save_connection(url: String, key: String, school: String) -> Dictionary:
    url = url.strip_edges().trim_suffix("/")
    key = key.strip_edges()
    school = school.strip_edges()
    if not url.begins_with("https://") and not url.begins_with("http://"):
        return {"ok":false, "error":"Supabase URL https:// ile başlamalı."}
    if key.is_empty() or school.is_empty():
        return {"ok":false, "error":"Anon key ve okul kimliği boş bırakılamaz."}
    api_base_url = url
    anon_key = key
    school_id = school
    var cfg := ConfigFile.new()
    cfg.load(CONFIG_PATH)
    cfg.set_value("connection", "url", api_base_url)
    cfg.set_value("connection", "anon_key", anon_key)
    cfg.set_value("connection", "school_id", school_id)
    var error := cfg.save(CONFIG_PATH)
    if error != OK:
        return {"ok":false, "error":"Bağlantı ayarları user://config.cfg dosyasına kaydedilemedi."}
    return {"ok":true}

func is_configured() -> bool:
    return not api_base_url.is_empty() and not anon_key.is_empty() and not school_id.is_empty()

func login(email: String, password: String) -> Dictionary:
    if not is_configured():
        return {"ok":false, "error":"Önce Supabase bağlantı ayarlarını kaydedin."}
    api.configure(api_base_url, anon_key, school_id)
    var result: Dictionary = await api.login(email.strip_edges(), password)
    if not result.ok:
        last_error = str(result.get("error", "Giriş başarısız."))
        status_message.emit(last_error, true)
        return result
    access_token = api.access_token
    school_id = api.school_id
    user_email = email.strip_edges()
    api.configure(api_base_url, anon_key, school_id, access_token)
    auth_changed.emit(true)
    api.connect_realtime()
    refresh_timer.start()
    await refresh_all()
    return {"ok":true}

func logout() -> void:
    refresh_timer.stop()
    if api:
        api.disconnect_realtime()
    access_token = ""
    user_email = ""
    is_online = false
    auth_changed.emit(false)
    connection_changed.emit(false)
    data_changed.emit()

func refresh_all() -> void:
    if access_token.is_empty() or is_loading:
        return
    is_loading = true
    var device_result: Dictionary = await api.fetch_devices()
    var state_result: Dictionary = await api.fetch_state()
    var command_result: Dictionary = await api.fetch_commands()
    if device_result.ok:
        devices = device_result.data if device_result.data is Array else []
    else:
        last_error = str(device_result.get("error", "Tahta listesi alınamadı."))
    if state_result.ok:
        var rows: Array = state_result.data if state_result.data is Array else []
        state_row = rows[0] if not rows.is_empty() else {}
    else:
        last_error = str(state_result.get("error", "Yayın durumu alınamadı."))
    if command_result.ok:
        commands = command_result.data if command_result.data is Array else []
    last_updated_unix = int(Time.get_unix_time_from_system())
    is_loading = false
    data_changed.emit()

func fetch_releases() -> void:
    var result: Dictionary = await github.fetch_latest()
    if not result.ok:
        last_error = str(result.get("error", "GitHub sürüm bilgisi alınamadı."))
        status_message.emit(last_error, true)

func set_refresh_interval(seconds: int) -> void:
    refresh_seconds = clampi(seconds, 5, 30)
    refresh_timer.wait_time = refresh_seconds
    if refresh_timer.time_left > 0.0:
        refresh_timer.start()
    var cfg := ConfigFile.new()
    cfg.load(CONFIG_PATH)
    cfg.set_value("settings", "refresh_seconds", refresh_seconds)
    cfg.save(CONFIG_PATH)

func send_command(target_device_id: String, command_name: String, payload: Dictionary = {}) -> void:
    var result: Dictionary = await api.enqueue_command(target_device_id, command_name, payload)
    if not result.ok:
        status_message.emit(str(result.get("error", "Komut gönderilemedi.")), true)
        return
    status_message.emit("Komut kuyruğa eklendi.", false)
    await refresh_all()

func send_command_to_all(command_name: String, payload: Dictionary = {}) -> void:
    var online_ids: Array[String] = []
    for device in devices:
        if _device_online(device):
            online_ids.append(str(device.get("device_id", "")))
    if online_ids.is_empty():
        status_message.emit("Çevrimiçi tahta bulunamadı.", true)
        return
    for device_id in online_ids:
        await send_command(device_id, command_name, payload)

func toggle_panel(widget_id: String, enabled: bool) -> void:
    var payload := get_payload()
    var layout: Dictionary = payload.get("layout", {})
    var widgets: Array = layout.get("widgets", [])
    var found := false
    for index in range(widgets.size()):
        if str(widgets[index].get("id", "")) == widget_id:
            widgets[index]["visible"] = enabled
            found = true
            break
    if found:
        layout["widgets"] = widgets
        payload["layout"] = layout
        await publish_payload(payload)

func add_announcement(title: String, body: String) -> void:
    var payload := get_payload()
    var content: Dictionary = payload.get("content", {})
    var list: Array = content.get("announcements", [])
    list.push_front({"id":"mobile-%d" % int(Time.get_unix_time_from_system()), "title":title.strip_edges(), "body":body.strip_edges(), "priority":"normal", "category":"Duyuru", "date":Time.get_date_string_from_system(), "active":true})
    content["announcements"] = list
    payload["content"] = content
    await publish_payload(payload)

func delete_announcement(item_id: String) -> void:
    var payload := get_payload()
    var content: Dictionary = payload.get("content", {})
    var list: Array = content.get("announcements", [])
    var filtered: Array = []
    for item in list:
        if str(item.get("id", "")) != item_id:
            filtered.append(item)
    content["announcements"] = filtered
    payload["content"] = content
    await publish_payload(payload)

func update_lunch(text: String) -> void:
    var payload := get_payload()
    var content: Dictionary = payload.get("content", {})
    var menus: Array = content.get("dormMenus", [])
    var today := Time.get_date_string_from_system()
    var updated := false
    for index in range(menus.size()):
        if str(menus[index].get("date", "")) == today:
            menus[index]["lunch"] = _split_meal(text)
            updated = true
            break
    if not updated:
        menus.append({"id":"mobile-menu-%d" % int(Time.get_unix_time_from_system()), "date":today, "lunch":_split_meal(text)})
    content["dormMenus"] = menus
    payload["content"] = content
    await publish_payload(payload)

func select_theme(theme_id: String) -> void:
    var payload := get_payload()
    var appearance: Dictionary = payload.get("appearance", {})
    appearance["themeId"] = theme_id
    payload["appearance"] = appearance
    await publish_payload(payload)

func publish_payload(payload: Dictionary) -> void:
    var version := int(state_row.get("version", 0))
    var result: Dictionary = await api.publish_state(payload, version, not state_row.is_empty())
    if not result.ok:
        status_message.emit(str(result.get("error", "Yayın kaydedilemedi.")), true)
        return
    var rows: Array = result.data if result.data is Array else []
    if not rows.is_empty():
        state_row = rows[0]
    else:
        state_row = {"version":version + 1, "payload":payload, "school_id":school_id}
    status_message.emit("Yeni düzen tüm ekranlara yayınlandı.", false)
    await refresh_all()

func get_payload() -> Dictionary:
    var payload: Variant = state_row.get("payload", {})
    return payload.duplicate(true) if payload is Dictionary else {}

func get_active_widgets() -> Array:
    var payload := get_payload()
    var layout: Dictionary = payload.get("layout", {})
    var widgets: Array = layout.get("widgets", [])
    if widgets.is_empty() and payload.get("panels") is Array:
        return payload.get("panels", [])
    return widgets

func online_device_count() -> int:
    var count := 0
    for device in devices:
        if _device_online(device):
            count += 1
    return count

func _device_online(device: Dictionary) -> bool:
    var status := str(device.get("status", "")).to_lower()
    return status in ["online", "active", "çevrimiçi", "online"]

func _split_meal(text: String) -> Array[String]:
    var result: Array[String] = []
    for part in text.split(",", false):
        if not part.strip_edges().is_empty():
            result.append(part.strip_edges())
    return result

func _on_refresh_timeout() -> void:
    await refresh_all()

func _on_realtime_changed(_table_name: String) -> void:
    await refresh_all()

func open_external(url: String) -> void:
    if url.begins_with("https://"):
        OS.shell_open(url)
