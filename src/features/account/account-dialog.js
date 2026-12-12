/**
 * ╔ PINGUIN NEXT — ACCOUNT DIALOG
 * ╠ ПРИЗНАЧЕННЯ: Змінює лише ім’я власного підтвердженого профілю.
 * ║ ЗАЛЕЖНОСТІ: Dialog, Input, Badge, Auth API.
 * ║ ПУБЛІЧНИЙ API: showAccountDialog().
 * ║ ПРИНЦИП: Спільні компоненти та перевірена сервером сесія.
 * ╚
 */
import { showDialog } from '../../ui/dialog/dialog.js';
import { createInput } from '../../ui/input/input.js';
import { createFieldStack } from '../../ui/compound-field/compound-field.js';
import { canMutate } from '../../core/access-policy.js';
import { requestAuth } from '../../core/auth-api.js';
import { showToast } from '../../ui/toast/toast.js';
import { createRoleBadge } from './role-badge.js';

export async function showAccountDialog(user,{onSaved}={}){
  const editable=canMutate(user.role);
  const name=createInput({label:'Ім’я',value:user.display_name||user.username,required:editable,readOnly:!editable});
  const login=createInput({label:'Логін',value:user.username,readOnly:true});
  const id=createInput({label:'ID користувача',value:user.id,readOnly:true});
  const role=createRoleBadge(user.role);
  const content=createFieldStack(name.element,login.element,role,id.element);
  const validate=()=>{const value=name.getValue().trim();const valid=Boolean(value)&&value.length<=128;name.setError(valid?'':'Вкажіть ім’я (до 128 символів)');return valid;};
  try{
    if(!editable)return await showDialog({title:'Кабінет',content,confirmText:'Закрити'});
    return await showDialog({title:'Кабінет',content,confirmText:'Зберегти',cancelText:'Скасувати',validate,
      onConfirm:async()=>{
        if(name.getValue().trim()===(user.display_name||user.username))return true;
        try{const result=await requestAuth('updateName',{display_name:name.getValue().trim()});onSaved?.(result.user);showToast('Ім’я збережено.',{type:'success'});return true;}
        catch(error){showToast(error.message,{type:'error'});return false;}
      }});
  }finally{[name,login,id].forEach(field=>field.destroy());}
}
