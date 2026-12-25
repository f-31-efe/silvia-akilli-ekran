extends Node

signal realtime_changed(table_name: String)
signal connection_state_changed(connected: bool)

var base_url := ""
var anon_key := ""
var access_token := ""
var school_id := ""
var _socket := WebSocketPeer.new()
var _realtime_requested := false
var _heartbeat := 0.0
var _message_ref := 0

func configure(url: String, key: String, school: String, token: String = "") -> void:
    base_url = url.strip_edges().trim_suffix("/")
    anon_key = key.strip_edges()
    school_id = school.strip_edges()
    access_token = token

func login(email: String, password: String) -> Dictionary:
    var result: Dictionary = await _request(HTTPClient.METHOD_POST, "/auth/v1/token?grant_type=password", {"email": email, "password": password}, false)
    if not result.ok:
        return {"ok": false, "error": _message(result, "Giriş yapılamadı. E-posta ve parolayı kontrol edin.")}
    var body: Dictionary = result.data
    access_token = str(body.get("access_token", ""))
    if access_token.is_empty():
        return {"ok": false, "error": "Supabase oturum anahtarı döndürmedi."}
    var user: Dictionary = body.get("user", {})
    var metadata: Dictionary = user.get("user_metadata", {})
    if school_id.is_empty():
        school_id = str(metadata.get("school_id", ""))
    if school_id.is_empty():
        return {"ok": false, "error": "Okul kimliği bulunamadı. İlk açılış ayarlarında okul kimliğini girin."}
    return {"ok": true, "user": user}

func fetch_devices() -> Dictionary:
    var path := "/rest/v1/silvia_devices?school_id=eq.%s&select=*&order=name.asc" % school_id.uri_encode()
    return await _request(HTTPClient.METHOD_GET, path)

func fetch_state() -> Dictionary:
    var path := "/rest/v1/silvia_state?school_id=eq.%s&select=*&limit=1" % school_id.uri_encode()
    return await _request(HTTPClient.METHOD_GET, path)

func fetch_commands() -> Dictionary:
    var path := "/rest/v1/silvia_commands?school_id=eq.%s&select=*&order=created_at.desc&limit=30" % school_id.uri_encode()
    return await _request(HTTPClient.METHOD_GET, path)

func enqueue_command(target_device_id: String, command_name: String, payload: Dictionary = {}) -> Dictionary:
    var row := {
        "school_id": school_id,
        "target_device_id": target_device_id if not target_device_id.is_empty() else null,
        "command": command_name,
        "payload": payload,
        "status": "pending",
        "result": null,
    }
    return await _request(HTTPClient.METHOD_POST, "/rest/v1/silvia_commands", row, true, "return=representation")

func publish_state(payload: Dictionary, current_version: int, state_exists: bool) -> Dictionary:
    var row := {"school_id": school_id, "version": current_version + 1, "payload": payload, "updated_at": Time.get_datetime_string_from_system(true)}
    if state_exists:
        var path := "/rest/v1/silvia_state?school_id=eq.%s" % school_id.uri_encode()
        return await _request(HTTPClient.METHOD_PATCH, path, row, true, "return=representation")
    return await _request(HTTPClient.METHOD_POST, "/rest/v1/silvia_state", row, true, "return=representation")

func connect_realtime() -> void:
    if base_url.is_empty() or anon_key.is_empty() or access_token.is_empty():
        return
    _socket = WebSocketPeer.new()
    var ws_url := base_url.replace("https://", "wss://").replace("http://", "ws://") + "/realtime/v1/websocket?apikey=%s&vsn=1.0.0" % anon_key.uri_encode()
    var error := _socket.connect_to_url(ws_url)
    if error != OK:
        connection_state_changed.emit(false)
        return
    _realtime_requested = true

func disconnect_realtime() -> void:
    _realtime_requested = false
    if _socket.get_ready_state() != WebSocketPeer.STATE_CLOSED:
        _socket.close()
    connection_state_changed.emit(false)

func _process(delta: float) -> void:
    if not _realtime_requested:
        return
    _socket.poll()
    var state := _socket.get_ready_state()
    if state == WebSocketPeer.STATE_OPEN:
        if _message_ref == 0:
            _join_channel()
        if _heartbeat > 25.0:
            _heartbeat = 0.0
            _socket.send_text(JSON.stringify({"topic":"phoenix","event":"heartbeat","payload":{},"ref":str(_next_ref())}))
        else:
            _heartbeat += delta
        while _socket.get_available_packet_count() > 0:
            var packet := _socket.get_packet().get_string_from_utf8()
            var parsed: Variant = JSON.parse_string(packet)
            if parsed is Dictionary:
                var event_name := str(parsed.get("event", ""))
                if event_name == "phx_reply" and not bool(parsed.get("payload", {}).get("status", "") == "error"):
                    connection_state_changed.emit(true)
                elif event_name == "postgres_changes":
                    var data: Dictionary = parsed.get("payload", {}).get("data", {})
                    realtime_changed.emit(str(data.get("table", "")))
    elif state == WebSocketPeer.STATE_CLOSED:
        _message_ref = 0
        connection_state_changed.emit(false)

func _join_channel() -> void:
    var filter := "school_id=eq." + school_id
    var changes: Array[Dictionary] = []
    for table_name in ["silvia_devices", "silvia_state", "silvia_commands"]:
        changes.append({"event":"*", "schema":"public", "table":table_name, "filter":filter})
    var ref := str(_next_ref())
    _socket.send_text(JSON.stringify({
        "topic":"realtime:public:silvia_control",
        "event":"phx_join",
        "payload":{"config":{"broadcast":{"ack":false,"self":false},"presence":{"key":""},"postgres_changes":changes},"access_token":access_token},
        "ref":ref,
        "join_ref":ref,
    }))

func _next_ref() -> int:
    _message_ref += 1
    return _message_ref

func _request(method: HTTPClient.Method, path: String, body: Variant = {}, authenticated: bool = true, prefer: String = "") -> Dictionary:
    if base_url.is_empty() or anon_key.is_empty():
        return {"ok":false, "error":"Supabase bağlantı ayarları eksik."}
    var http := HTTPRequest.new()
    add_child(http)
    http.timeout = 20.0
    var headers := PackedStringArray(["apikey: " + anon_key, "Content-Type: application/json", "Accept: application/json"])
    if authenticated and not access_token.is_empty():
        headers.append("Authorization: Bearer " + access_token)
    elif authenticated:
        headers.append("Authorization: Bearer " + anon_key)
    if not prefer.is_empty():
        headers.append("Prefer: " + prefer)
    var payload := "" if body == {} else JSON.stringify(body)
    var error := http.request(base_url + path, headers, method, payload)
    if error != OK:
        http.queue_free()
        return {"ok":false, "error":"Sunucuya istek gönderilemedi. Bağlantıyı kontrol edip yeniden deneyin."}
    var response: Array = await http.request_completed
    http.queue_free()
    var code: int = int(response[1])
    var text := (response[3] as PackedByteArray).get_string_from_utf8()
    var parsed: Variant = JSON.parse_string(text) if not text.is_empty() else {}
    var data: Variant = parsed if parsed != null else {}
    if code < 200 or code >= 300:
        return {"ok":false, "code":code, "data":data, "error":_message({"data":data}, "Supabase isteği başarısız oldu (%d)." % code)}
    return {"ok":true, "code":code, "data":data}

func _message(result: Dictionary, fallback: String) -> String:
    var data: Variant = result.get("data", {})
    if data is Dictionary:
        for key in ["msg", "message", "error_description", "error"]:
            var value := str(data.get(key, ""))
            if not value.is_empty():
                return value
    return fallback
