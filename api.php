<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
date_default_timezone_set('Europe/Moscow');
function reply($data, $code=200){
    http_response_code($code);
    echo json_encode($data);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['CONTENT_TYPE']??'') !== 'application/json') reply([],405);
session_start(['cookie_httponly'=>true,'cookie_samesite'=>'Strict','cookie_lifetime'=>2592000,'use_strict_mode'=>1]);
$owner=hash('sha256',session_id());
session_write_close();
$d=json_decode(file_get_contents('php://input'),true);
$action=$d['action']??'';
try{
    $db=new PDO('mysql:host=localhost;dbname=citydrive;charset=utf8mb4','www-data','',[PDO::ATTR_EMULATE_PREPARES=>false]);
    function queryDB($sql,...$params){
        global $db;
        $stmt=$db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }
    if ($action==='cancel'){
        queryDB('DELETE FROM reservations WHERE owner=? AND id=?',$owner,(int)$d['id']);
        reply([]);
    }
    if ($action==='mine') reply(queryDB('SELECT id,car,pickup,dropoff,place,total FROM reservations WHERE owner=? ORDER BY id DESC',$owner)->fetchAll(PDO::FETCH_ASSOC));
    $from=$d['from']??'';
    $to=$d['to']??'';
    foreach([$from,$to] as $v) if(!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v)||date('Y-m-d',strtotime($v))!==$v)reply(['error'=>'Проверьте даты'],422);
    $days=(strtotime($to)-strtotime($from))/86400;
    if($from<date('Y-m-d')||$days<1||$days>30||$from>date('Y-m-d',strtotime('+1 year')))reply(['error'=>'Выберите от 1 до 30 суток в течение ближайшего года'],422);
    $busy='SELECT car FROM reservations WHERE pickup < ? AND dropoff > ?';
    if($action==='search')reply(queryDB($busy,$to,$from)->fetchAll(PDO::FETCH_COLUMN));
    $cars=json_decode(file_get_contents(__DIR__.'/cars.json'),true);
    $car=(int)($d['car']??0);
    $place=$d['place']??null;
    if($action!=='book'||!isset($cars[$car-1])||!in_array($place,[0,1,2],true))reply([],422);
    if(!queryDB('SELECT GET_LOCK(?,5)','citydrive-'.$car)->fetchColumn())reply(['error'=>'Повторите попытку'],409);
    if(queryDB($busy.' AND car=?',$to,$from,$car)->fetchColumn())reply(['error'=>'Автомобиль уже занят. Измените даты.'],409);
    queryDB('INSERT INTO reservations(owner,car,pickup,dropoff,place,total) VALUES(?,?,?,?,?,?)',$owner,$car,$from,$to,$place,$days*$cars[$car-1]['rate']);
    reply(['id'=>$db->lastInsertId()]);
}catch(Throwable $e){error_log($e->getMessage());reply(['error'=>'Сервис бронирования временно недоступен'],503);}
